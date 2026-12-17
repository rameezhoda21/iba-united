import "./style.css";
import "./themes.css";
import "@fontsource/anton/latin-400.css";
import "./club.css";
import "./team.css";
import "./motion.css";
export const metadata = {
  title: "IBA UNITED",
  icons: { icon: "/iba-united.svg" },
  description: "Team management and season analytics",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.getItem('iba.theme')||'lights'}catch{}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
