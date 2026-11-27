import * as React from "react"

const MOBILE_BREAKPOINT = 768

function getSnapshot() {
  return typeof window !== "undefined"
    ? window.innerWidth < MOBILE_BREAKPOINT
    : false
}

export function useIsMobile() {
  return React.useSyncExternalStore(
    (callback) => {
      if (typeof window === "undefined") {
        return () => {}
      }

      const mediaQuery = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
      const onChange = () => callback()

      mediaQuery.addEventListener("change", onChange)

      return () => {
        mediaQuery.removeEventListener("change", onChange)
      }
    },
    getSnapshot,
    () => false
  )
}
