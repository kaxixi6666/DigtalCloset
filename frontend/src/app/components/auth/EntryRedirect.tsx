import { Navigate } from "react-router";
import { hasAuthSession } from "../../auth";

/** Shows login on a first visit and the profile when a session is saved. */
export function EntryRedirect() {
  return <Navigate to={hasAuthSession() ? "/profile" : "/login"} replace />;
}
