import type {Metadata} from 'next';
import RouteTransition from './route-transition';
import BrowserCallProvider from './browser-call-provider';
import './globals.css';
import './workspace-theme.css';
import './mobile.css';
import './agent-tools.css';
export const metadata:Metadata={title:'Cartlyst — Your local connection',description:'Discover products from local retailers, or bring your store inventory online with Cartlyst.',icons:{icon:'/images/cartlyst-mark.webp',shortcut:'/images/cartlyst-mark.webp'}};
export const viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#080d0b'};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body><BrowserCallProvider><RouteTransition>{children}</RouteTransition></BrowserCallProvider></body></html>;}
