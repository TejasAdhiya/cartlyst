import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'Cart List — Retail inventory',description:'Store registration and organized spreadsheet inventory for electronics retailers.',icons:{icon:'/favicon.svg',shortcut:'/favicon.svg'}};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body>{children}</body></html>;}
