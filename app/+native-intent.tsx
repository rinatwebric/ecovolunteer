export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}) {
  if (!path || path === "/") return "/";
  return path.startsWith("/") ? path : `/${path}`;
}
