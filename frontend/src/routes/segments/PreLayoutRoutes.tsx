import { Route } from "react-router-dom";

import Landing from "../../pages/Landing/Landing";
import Login from "../../pages/Login/Login";
import Register from "../../pages/Register/Register";
import RegisterTwo from "../../pages/RegisterTwo/RegisterTwo";
import AdminLogin from "../../pages/AdminLogin/AdminLogin";
import AdminRegister from "../../pages/AdminRegister/AdminRegister";
import VerifyOTP from "../../pages/VerifyOTP/VerifyOTP";
import ForgotPassword from "../../pages/ForgotPassword/ForgotPassword";
import ResetPassword from "../../pages/ResetPassword/ResetPassword";
import SelectRole from "../../pages/SelectRole/SelectRole";
import SelectRoleTwo from "../../pages/SelectRoleTwo/SelectRoleTwo";
import ListingDetails from "../../pages/ListingDetails/ListingDetails";
import PublicDocumentVerification from "../../pages/PublicDocumentVerification/PublicDocumentVerification";

export function RoutesSegment() {
  return (
    <>
      <Route path="/" element={<Landing />} />

      <Route path="/login" element={<Login />} />

      <Route path="/register" element={<Register />} />
      <Route path="/register-two" element={<RegisterTwo />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin/register" element={<AdminRegister />} />

      <Route path="/verify-otp" element={<VerifyOTP />} />

      <Route path="/forgot-password" element={<ForgotPassword />} />

      <Route path="/reset-password" element={<ResetPassword />} />

      <Route path="/select-role" element={<SelectRole />} />

      <Route path="/select-role-two" element={<SelectRoleTwo />} />


      <Route
                path="/listing-details"
                element={<ListingDetails />}
              />
    
      <Route
        path="/document-vault/verify/:token"
        element={<PublicDocumentVerification />}
      />
</>
  );
}
