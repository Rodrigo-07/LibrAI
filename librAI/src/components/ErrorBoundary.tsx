import { Component, type ErrorInfo, type ReactNode } from "react";

// Segura um erro de desenho para a tela não ficar em branco. Sem fallback, mostra
// uma página com o caminho de volta e o texto do erro para quem está desenvolvendo.
// resetKey: quando muda, a parte protegida é desenhada de novo.

interface Props { children: ReactNode; fallback?: ReactNode; resetKey?: unknown }
interface State { error: Error | null; stack: string }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, stack: "" };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Erro na tela:", error, info.componentStack);
    this.setState({ stack: info.componentStack ?? "" });
  }

  componentDidUpdate(previous: Props) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null, stack: "" });
  }

  render() {
    const { error, stack } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;
    const where = stack.trim().split("\n").slice(0, 6).map(line => line.trim()).join("\n");
    return (
      <div className="min-h-screen bg-paper grid place-items-center p-6">
        <main className="w-full max-w-xl rounded-3xl bg-white border-2 border-[#dadfea] p-6 flex flex-col items-center gap-4 text-center">
          <span className="text-6xl" aria-hidden="true">🛠️</span>
          <h1 className="font-head text-2xl m-0">Esta tela encontrou um problema</h1>
          <p className="m-0 text-slate-600">O que vocês já aprenderam continua guardado. Voltem para as trilhas e tentem de novo.</p>
          <button type="button" onClick={() => { window.location.hash = ""; window.location.reload(); }}
            className="rounded-full h-14 px-6 font-head text-lg text-deep bg-sun border-2 border-gold shadow-[0_5px_0_#c99620] active:translate-y-1 transition">
            Voltar para as trilhas
          </button>
          <details className="w-full text-left text-sm text-slate-600">
            <summary className="cursor-pointer">Detalhe do erro</summary>
            <pre className="mt-2 mb-0 rounded-2xl bg-slate-100 p-3 overflow-x-auto whitespace-pre-wrap break-words">{`${error.name}: ${error.message}\n${where}`}</pre>
          </details>
        </main>
      </div>
    );
  }
}
