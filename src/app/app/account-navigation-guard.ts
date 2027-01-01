// A retained route can leave hidden DOM behind. Only the visible editor may
// prompt or block navigation; hidden drafts never affect other workspaces.
export function visibleAccountChange(selector: string, root: ParentNode = document): boolean {
  return Array.from(root.querySelectorAll(selector)).some(el => el.getClientRects().length > 0);
}

export function allowAccountNavigation(): boolean {
  if (visibleAccountChange('[data-account-saving="true"]')) {
    window.alert("A change is being saved. Wait for the result before leaving.");
    return false;
  }
  return !visibleAccountChange('[data-account-dirty="true"]') || window.confirm("Discard unsaved changes?");
}
