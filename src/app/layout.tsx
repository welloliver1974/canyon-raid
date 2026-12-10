import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Canyon Strike 2.5D',
  description:
    '2.5D HD vertical arcade river-attack shooter.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#07131a',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        {/*
          SDKs de portal só entram quando o host é do portal: fora dele o
          init do CrazyGames espera 7 s e cai em 'disabled'. Detecção inline
          para não bloquear o primeiro paint com um bundle extra.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var h=location.hostname.toLowerCase();
var isDomain=function(d){return h===d||h.slice(-(d.length+1))==='.'+d;};
if(isDomain('crazygames.com')||isDomain('crazygames.dev')){
  var s=document.createElement('script');s.src='https://sdk.crazygames.com/crazygames-sdk-v3.js';s.async=true;document.head.appendChild(s);
}else if(isDomain('gamedistribution.com')||location.search.indexOf('gd_sdk')>-1){
  window.GD_OPTIONS={gameId:'CANV0N-STRIKE',onEvent:function(e){
    if(e.name==='SDK_GAME_PAUSE'){window.dispatchEvent(new Event('canyon-sdk-pause'));}
    if(e.name==='SDK_GAME_START'){window.dispatchEvent(new Event('canyon-sdk-start'));}
  }};
  var g=document.createElement('script');g.src='https://html5.api.gamedistribution.com/main.min.js';g.async=true;document.head.appendChild(g);
}}catch(_){}})();`,
          }}
        />
      </head>
      <body className="bg-[#07131a] text-slate-100 antialiased selection:bg-cyan-500/30">
        {children}
      </body>
    </html>
  );
}
