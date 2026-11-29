// Axial reach distinguishes the profiles even where they overlap the base.
// Each shape contains the original circular ring around the unchanged hole.
export function mountProfile(kind,radius,left){
  const axial=radius*(kind==='oval'?1.32:kind==='tab'?1.26:1)
  const across=radius*(kind==='oval'?1.64:kind==='tab'?1.43:1)
  return {
    halfX:left?axial:across,
    halfY:left?across:axial,
    corner:kind==='tab'?radius*.17:0,
  }
}
