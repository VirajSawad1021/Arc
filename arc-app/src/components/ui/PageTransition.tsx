'use client';
/**
 * PageTransition
 *
 * Wraps page content with a subtle fade + translateY entrance animation
 * using framer-motion.  Use the `pathname` prop (from `usePathname()`) as
 * the AnimatePresence `key` so each route change triggers a fresh animation.
 *
 * Usage (inside AppLayout or per-page):
 *   <PageTransition pathname={pathname}>
 *     {children}
 *   </PageTransition>
 */
import { motion, AnimatePresence } from 'framer-motion';

interface PageTransitionProps {
  children: React.ReactNode;
  /** Unique key to trigger re-animation on route change — pass `usePathname()` */
  pathname: string;
}

const variants = {
  hidden: { opacity: 0, y: 10 },
  enter:  { opacity: 1, y: 0,  transition: { duration: 0.22, ease: 'easeOut' as const } },
  exit:   { opacity: 0, y: -6, transition: { duration: 0.15, ease: 'easeIn'  as const } },
};

export default function PageTransition({ children, pathname }: PageTransitionProps) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        variants={variants}
        initial="hidden"
        animate="enter"
        exit="exit"
        className="h-full"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
