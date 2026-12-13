import { Navigate, Outlet } from "react-router-dom";
import { useHouseholdSnapshot } from "../hooks/useHouseholdSync.ts";
import { useAuth } from "../hooks/index.ts";

const AuthRoutes = () => {
  const { isAuthenticated } = useAuth();

  const snapshot = useHouseholdSnapshot();
  return isAuthenticated ? <Outlet context={snapshot} /> : <Navigate to="/login" />;
};

export default AuthRoutes;

