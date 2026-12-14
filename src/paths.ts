export function assetPath(path: string) {
  if (path.startsWith("blob:")) return path;
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, "")}`;
}
