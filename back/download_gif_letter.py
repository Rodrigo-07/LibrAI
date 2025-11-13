import os
import string
import requests

# Pasta onde os arquivos serão salvos
PASTA_SAIDA = "gifs_letras_libras"

# URL base (só muda a letra + .gif no final)
BASE_URL = "https://acervo.sead.ufes.br/materiais/artes/libras/assets/img/letras/{letra}.gif"

def main():
    # Cria a pasta se não existir
    os.makedirs(PASTA_SAIDA, exist_ok=True)

    # Loop por todas as letras de A a Z
    for letra in string.ascii_uppercase:
        letra_url = letra.lower()  # URL usa letra minúscula (ex: b.gif)
        url = BASE_URL.format(letra=letra_url)

        nome_arquivo = f"letra_{letra}.gif"
        caminho_arquivo = os.path.join(PASTA_SAIDA, nome_arquivo)

        print(f"Baixando {letra} de {url} ...")

        try:
            resp = requests.get(url)
            resp.raise_for_status()  # levanta erro se o status não for 200

            with open(caminho_arquivo, "wb") as f:
                f.write(resp.content)

            print(f"✔ Salvo em: {caminho_arquivo}")
        except requests.RequestException as e:
            print(f"✖ Erro ao baixar {letra}: {e}")

if __name__ == "__main__":
    main()
