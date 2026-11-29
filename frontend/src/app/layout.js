import './globals.css';

export const metadata = {
  title: 'Sprint Risk & Capacity Planning Studio',
  description:
    'Interactive drag-and-drop sprint planning board with transparent real-time risk heuristics and velocity simulation.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-cyan-400 selection:text-slate-950">
        {children}
      </body>
    </html>
  );
}
