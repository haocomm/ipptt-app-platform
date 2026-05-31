'use client';

export default function OfflinePage() {
  return (
    <html lang="th">
      <body
        style={{
          margin: 0,
          padding: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
          backgroundColor: "#0A1929", // Dark theme navy (per CLAUDE.md dark theme)
          color: "#B2BAC2", // MUI grey.400 equivalent
          fontFamily: "'Roboto', 'Helvetica', 'Arial', sans-serif",
          textAlign: "center",
        }}
      >
        <h1
          style={{
            fontSize: "2rem",
            fontWeight: 600,
            color: "#fff",
            marginBottom: "0.5rem",
          }}
        >
          You are Offline
        </h1>
        <p
          style={{
            fontSize: "1.1rem",
            maxWidth: "400px",
            lineHeight: 1.6,
            color: "#B2BAC2",
          }}
        >
          The dashboard cannot be reached right now. Please check your internet connection and try again.
        </p>
        <button
          onClick={() => window.location.reload()}
          style={{
            marginTop: "1.5rem",
            padding: "10px 24px",
            fontSize: "1rem",
            fontWeight: 500,
            color: "#fff",
            backgroundColor: "#5C6BC0", // Indigo accent (per CLAUDE.md dark theme)
            border: "none",
            borderRadius: "8px",
            cursor: "pointer",
          }}
        >
          Retry
        </button>
      </body>
    </html>
  );
}
