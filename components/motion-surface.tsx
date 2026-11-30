"use client";

import { motion,useReducedMotion } from "framer-motion";

export function MotionSurface({children,className}:{children:React.ReactNode;className?:string}){
  const reduce=useReducedMotion();
  return <motion.div className={className} initial={false} whileHover={reduce?undefined:{y:-2}} transition={{type:"spring",stiffness:260,damping:24}}>{children}</motion.div>;
}
