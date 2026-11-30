'use client';
import {useEffect,useRef} from 'react';
import {motion,useReducedMotion} from 'motion/react';
import {ArrowUpRight,Check} from 'lucide-react';
export default function CallOutro({storeName,time,onDone}:{storeName:string;time:string;onDone:()=>void}){
 const done=useRef(onDone);done.current=onDone;const reduced=useReducedMotion();
 useEffect(()=>{const timer=setTimeout(()=>done.current(),2800);return()=>clearTimeout(timer);},[]);
 return <motion.div className="web-call-outro" role="status" initial={reduced?false:{opacity:0,scale:.85}} animate={{opacity:1,scale:1}}><div className="web-outro-orbit"><motion.span initial={reduced?false:{scale:0}} animate={{scale:1}} transition={{type:'spring',delay:.15}}><Check size={44}/></motion.span><i/><i/></div><span className="web-outro-kicker">CONVERSATION COMPLETE</span><h2>A little closer<br/>to your next find.</h2><p>{storeName}</p><time>{time} together</time><div className="web-outro-history">Your conversation is being added to history.</div><button onClick={()=>done.current()}>Back to dashboard <ArrowUpRight size={16}/></button><div className="web-outro-progress"><motion.i initial={{scaleX:0}} animate={{scaleX:1}} transition={{duration:2.8,ease:'linear'}}/></div><small>Returning to your dashboard…</small></motion.div>;
}
