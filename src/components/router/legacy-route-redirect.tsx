import { Navigate, useLocation } from "react-router-dom";

export function LegacyRouteRedirect({ to }: { to: string }) {
  const { search, hash } = useLocation();

  return <Navigate replace to={{ pathname: to, search, hash }} />;
}
