'use client';
import NextLink from 'next/link';
import {usePathname} from 'next/navigation';
import {useRouteTransition} from './route-transition';
export default function TransitionLink({onClick,...props}:React.ComponentProps<typeof NextLink>){
 const navigate=useRouteTransition();const pathname=usePathname();
 return <NextLink {...props} onClick={event=>{onClick?.(event);const href=typeof props.href==='string'?props.href:'';
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||props.target==='_blank'||props.download||!navigate||!href.startsWith('/')||href.startsWith('//')||href.split(/[?#]/)[0]===pathname)return;
  event.preventDefault();navigate(href);
 }}/>;
}
