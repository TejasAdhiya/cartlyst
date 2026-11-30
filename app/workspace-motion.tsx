'use client';
import {motion,useReducedMotion,useScroll,useSpring} from 'motion/react';
export default function WorkspaceMotion(){const reduced=useReducedMotion();const {scrollYProgress}=useScroll();const progress=useSpring(scrollYProgress,{stiffness:90,damping:28});return <><motion.div className="workspace-progress" style={{scaleX:reduced?1:progress}} aria-hidden="true"/><div className="workspace-atmosphere" aria-hidden="true"><i/><i/></div></>;}
