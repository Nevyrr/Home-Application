import { lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./pages/Layout.tsx";
import NotFound from "./pages/NotFound.tsx";
import AuthRoutes from "./routes/AuthRoutes.tsx";
import GuestRoutes from "./routes/GuestRoutes.tsx";

const Login = lazy(() => import("./pages/users/Login.tsx"));
const Register = lazy(() => import("./pages/users/Register.tsx"));
const ForgotPassword = lazy(() => import("./pages/users/ForgotPassword.tsx"));
const ResetPassword = lazy(() => import("./pages/users/ResetPassword.tsx"));
const Dashboard = lazy(() => import("./pages/users/Dashboard.tsx"));
const ShoppingTab = lazy(() => import("./pages/tabs/ShoppingTab.tsx"));
const ReminderTab = lazy(() => import("./pages/tabs/ReminderTab.tsx"));
const TacoTab = lazy(() => import("./pages/tabs/TacoTab.tsx"));
const NonoTab = lazy(() => import("./pages/tabs/NonoTab.tsx"));
const Home = lazy(() => import("./pages/Home.tsx"));
const House = lazy(() => import("./pages/House.tsx"));
const Family = lazy(() => import("./pages/Family.tsx"));
const Children = lazy(() => import("./pages/Children.tsx"));

const Vouchers = lazy(() => import("./pages/Vouchers.tsx"));
const Tags = lazy(() => import("./pages/Tags.tsx"));

const App = () => {

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route path="nfc/:id" element={null} />
          <Route path="taco/nfc" element={null} />
          <Route element={<AuthRoutes />}>
            <Route path="tablet" element={<Navigate replace to="/?salon=1" />} />
            <Route path="fridge/:mode?" element={<Navigate replace to="/house" />} />
            <Route path="vouchers" element={<Vouchers />} />
            <Route path="tags" element={<Tags />} />
            <Route index element={<Home />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="shopping" element={<ShoppingTab />} />
            <Route path="reminders" element={<ReminderTab />} />
            <Route path="taco" element={<TacoTab />} />
            <Route path="nono" element={<NonoTab />} />
            <Route path="house" element={<House />} />
            <Route path="family" element={<Family />} />
            <Route path="children" element={<Children />} />
          </Route>

          <Route element={<GuestRoutes />}>
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
            <Route path="reset-password" element={<ResetPassword />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};
export default App;

