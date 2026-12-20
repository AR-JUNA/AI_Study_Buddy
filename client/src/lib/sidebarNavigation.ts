export function shouldCloseMobileSidebar(
  currentLocation: string,
  destination: string,
  isMobile: boolean
) {
  return isMobile && currentLocation !== destination;
}
