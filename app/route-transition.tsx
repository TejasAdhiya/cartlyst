'use client';
import {createContext,useContext,useEffect,useRef,useState} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {ArrowUpRight,ShoppingBag,Store} from 'lucide-react';
import './route-transition.css';
export const RouteTransitionContext=createContext<((href:string)=>void)|null>(null);
export default function RouteTransition({children}:{children:React.ReactNode}){
 const pathname=usePathname();const router=useRouter();const reduced=useReducedMotion();
 const [destination,setDestination]=useState<string|null>(null);const navigation=useRef<ReturnType<typeof setTimeout>|null>(null);const recovery=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>{setDestination(null);if(navigation.current)clearTimeout(navigation.current);if(recovery.current)clearTimeout(recovery.current);},[pathname]);
 useEffect(()=>()=>{if(navigation.current)clearTimeout(navigation.current);if(recovery.current)clearTimeout(recovery.current);},[]);
 function navigate(href:string){if(destination)return;if(reduced){router.push(href);return;}setDestination(href);navigation.current=setTimeout(()=>router.push(href),280);recovery.current=setTimeout(()=>setDestination(null),6500);}
 const retailer=destination?.startsWith('/workspace')||destination?.startsWith('/for-retailers');
 return <RouteTransitionContext.Provider value={navigate}><motion.div key={pathname} className="route-scene" initial={reduced?false:{opacity:0,y:10}} animate={{opacity:1,y:0}} transition={{duration:.42,ease:[.22,1,.36,1]}}>{children}</motion.div>
 <AnimatePresence>{destination&&<motion.div className="route-curtain" role="status" aria-live="polite" aria-label={retailer?'Opening retailer workspace':'Opening customer experience'} initial={{y:'100%'}} animate={{y:0}} exit={{y:'-100%'}} transition={{duration:.36,ease:[.76,0,.24,1]}}><div className="route-curtain-grid" aria-hidden="true"/><div className="route-curtain-copy"><span className="route-curtain-label">CARTLYST / {retailer?'FOR RETAILERS':'FOR CUSTOMERS'}</span><span className="route-curtain-symbol" aria-hidden="true">{retailer?<Store size={38}/>:<ShoppingBag size={38}/>}</span><strong>{retailer?<>Your store.<br/><em>More connected.</em></>:<>Your next find.<br/><em>A little closer.</em></>}</strong><span className="route-curtain-foot">{retailer?'Opening your workspace':'Opening your local shopping experience'}<ArrowUpRight size={18}/></span></div></motion.div>}</AnimatePresence></RouteTransitionContext.Provider>;
}
export function useRouteTransition(){return useContext(RouteTransitionContext);}
