"""Monta o banco de frases de Libras do SignVerse-2M usado na conversa com frases reais.

Baixa do Hugging Face os arquivos .tar que têm vídeos de Libras (cerca de 49 GB em 98
arquivos, um de cada vez por tarefa), lê só os vídeos de Libras de cada um, converte cada
trecho de legenda em uma frase (veja convert_signverse.py) e apaga o .tar. O banco fica
em back/frases, fora do Git: são pontos e legendas de pessoas reais, de uso não comercial
(CC BY-NC 4.0).

    back/frases/index.jsonl      uma frase por linha: id, vídeo, texto, duração, posição no arquivo do vídeo
    back/frases/<vídeo>.npy      int16 (quadros, 2 mãos, 21 pontos, x e y) em milésimos de largura de ombro

O comando pode ser interrompido e repetido: os arquivos já convertidos ficam em done.txt.

    .venv/bin/python build_phrase_bank.py
    .venv/bin/python build_phrase_bank.py --limit 3        # só os três primeiros arquivos, para testar
"""
import argparse
import csv
import io
import json
import subprocess
import tarfile
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

from convert_signverse import parse_captions, read_frames, video_phrases

HERE = Path(__file__).resolve().parent
REPO = "https://huggingface.co/datasets/SignerX/SignVerse-2M/resolve/main/"
MISSING = -32768            # mão não vista no quadro
LOCK = threading.Lock()


def fetch(name, target=None):
    """Baixa um arquivo do repositório do conjunto com o curl. Sem target, devolve o conteúdo.

    O curl usa os certificados do sistema; o Python deste ambiente não os encontra em todas as redes."""
    command = ["curl", "--silent", "--show-error", "--fail", "--location", "--retry", "3", "--user-agent", "curl", REPO + name]
    if target is None:
        return subprocess.run(command, check=True, capture_output=True, timeout=300).stdout
    # Conexão parada por um minuto é abandonada; a nova tentativa continua de onde o arquivo parou.
    subprocess.run(command + ["--output", str(target), "--continue-at", "-", "--speed-limit", "2000", "--speed-time", "60",
                              "--retry-all-errors", "--retry-delay", "5"], check=True, timeout=3600)


def libras_archives():
    """Arquivos .tar que têm vídeos de Libras: {arquivo: {ids dos vídeos}}."""
    split = csv.DictReader(io.StringIO(fetch("SignVerse-2M-metadata_split.csv").decode("utf-8")))
    libras = {row["video_id"] for row in split if row["sign_language"] == "bzs"}
    uploaded = json.loads(fetch("runtime_state/archive_upload_progress.json"))["uploaded_folders"]
    archives = {}
    for video, archive in uploaded.items():
        if video in libras:
            archives.setdefault(archive, set()).add(video)
    return archives


def to_array(frames):
    """Quadros no formato do robô -> int16 (quadros, 2, 21, 2), sem a profundidade (que é zero)."""
    out = np.full((len(frames), 2, 21, 2), MISSING, dtype=np.int16)
    for t, frame in enumerate(frames):
        for slot in (0, 1):
            if frame[slot] is not None:
                out[t, slot] = np.clip(np.asarray(frame[slot]).reshape(21, 3)[:, :2], -32000, 32000)
    return out


def convert_video(video, captions, poses, out, seconds):
    """Grava as frases de um vídeo e devolve as linhas do índice."""
    segments = parse_captions(captions.decode("utf-8", errors="replace"))
    frames, fps = read_frames(io.BytesIO(poses))
    kept, out_fps, timing = video_phrases(frames, fps, segments, seconds)
    if not kept:
        return []
    rows, arrays, offset = [], [], 0
    for visible, number, text, motion, head in sorted(kept, key=lambda item: item[1]):
        array = to_array(motion)
        rows.append(dict(id=f"{video}-{number:03d}", video=video, text=text, seconds=round(len(array) / out_fps, 2), timing=timing,
                         fps=round(out_fps, 3), head=head, visible=round(visible, 2), offset=offset, count=len(array)))
        arrays.append(array)
        offset += len(array)
    np.save(out / f"{video}.npy", np.concatenate(arrays))
    return rows


def convert_archive(name, videos, out, seconds, scratch):
    path = Path(scratch) / name
    try:
        fetch(f"dataset/{name}", path)
        return convert_downloaded(name, path, videos, out, seconds)
    finally:
        path.unlink(missing_ok=True)


def convert_downloaded(name, path, videos, out, seconds):
    rows, found, count = [], {}, 0
    with tarfile.open(path) as tar:
        for member in tar:
            parts = member.name.strip("/").split("/")
            if not member.isfile() or parts[0] not in videos:
                continue
            kind = "captions" if len(parts) == 3 and parts[1] == "captions" and parts[2].endswith(".vtt") else \
                   "poses" if parts[1:] == ["npz", "poses.npz"] else None
            files = found.setdefault(parts[0], {})
            if not kind or kind in files:
                continue
            files[kind] = tar.extractfile(member).read()
            if len(files) == 2:         # legenda e pontos lidos: converte e libera a memória
                count += 1
                try:
                    rows += convert_video(parts[0], files["captions"], files["poses"], out, seconds)
                except Exception as error:      # um vídeo ilegível não derruba o arquivo inteiro
                    print(f"  {parts[0]}: ignorado ({type(error).__name__}: {error})", flush=True)
                found[parts[0]] = {"captions": b"", "poses": b""}
    with LOCK:
        with open(out / "index.jsonl", "a", encoding="utf-8") as index:
            for row in rows:
                index.write(json.dumps(row, ensure_ascii=False) + "\n")
        with open(out / "done.txt", "a") as done:
            done.write(name + "\n")
    return count, len(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", type=Path, default=HERE.parents[1] / "back" / "frases")
    parser.add_argument("--limit", type=int, help="Converte só os primeiros arquivos")
    parser.add_argument("--jobs", type=int, default=3, help="Arquivos baixados ao mesmo tempo")
    parser.add_argument("--scratch", type=Path, help="Pasta para os .tar durante a conversão (padrão: pasta temporária do sistema)")
    parser.add_argument("--seconds", type=float, nargs=2, default=(1.5, 10.0), metavar=("MIN", "MAX"), help="Duração aceita de cada frase")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    done = set((args.out / "done.txt").read_text().split()) if (args.out / "done.txt").exists() else set()
    archives = libras_archives()
    todo = sorted(name for name in archives if name not in done)[: args.limit]
    print(f"{len(archives)} arquivos com Libras, {len(done)} já convertidos, {len(todo)} nesta execução", flush=True)
    if args.scratch:
        args.scratch.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.scratch) as scratch, ThreadPoolExecutor(args.jobs) as pool:
        jobs = {name: pool.submit(convert_archive, name, archives[name], args.out, args.seconds, scratch) for name in todo}
        for count, (name, job) in enumerate(jobs.items(), 1):
            try:
                videos, phrases = job.result()
                print(f"[{count}/{len(todo)}] {name}: {videos} vídeos, {phrases} frases", flush=True)
            except Exception as error:
                print(f"[{count}/{len(todo)}] {name}: falhou ({type(error).__name__}: {error})", flush=True)


if __name__ == "__main__":
    main()
