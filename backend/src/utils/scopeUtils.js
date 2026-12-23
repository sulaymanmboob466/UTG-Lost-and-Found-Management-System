/**
 * Shared ID and faculty-scope helpers used by item and claim controllers.
 */

export function isSameId(a, b) {
  return Boolean(a && b && a.toString() === b.toString());
}

export function isAssignedToItemFaculty(user, item) {
  return (
    isSameId(user.campus?._id || user.campus, item.campus?._id || item.campus) &&
    isSameId(user.faculty?._id || user.faculty, item.faculty?._id || item.faculty)
  );
}
