import { useLocation } from "wouter";

export default function NotFound() {
  const [, setLocation] = useLocation();

  const handleGoHome = () => {
    setLocation("/");
  };

  return (
    <div style={{ textAlign: "center", padding: "2rem" }}>
      <h1>404 - Página não encontrada</h1>
      <p>A página que você está procurando não existe.</p>
      <button onClick={handleGoHome} style={{ padding: "0.5rem 1rem", marginTop: "1rem" }}>
        Voltar para Home
      </button>
    </div>
  );
}
