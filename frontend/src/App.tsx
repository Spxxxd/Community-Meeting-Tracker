import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import { RequireAdminPage, RequireAuth } from "@/components/Guard";
import Landing from "@/pages/Landing";
import Dashboard from "@/pages/Dashboard";
import Meetings from "@/pages/Meetings";
import MeetingDetail from "@/pages/MeetingDetail";
import Decisions from "@/pages/Decisions";
import ActionsPage from "@/pages/ActionsPage";
import Archive from "@/pages/Archive";
import Users from "@/pages/Users";
import SignInPage from "@/pages/SignIn";
import SignUpPage from "@/pages/SignUp";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
// ClerkAuthProvider must sit inside the app's one Router and wrap the Routes.
export default function App() {
  return (
    <ClerkAuthProvider>
      <Toaster />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/sign-in/*" element={<SignInPage />} />
        <Route path="/sign-up/*" element={<SignUpPage />} />
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <Dashboard />
            </RequireAuth>
          }
        />
        <Route
          path="/meetings"
          element={
            <RequireAuth>
              <Meetings />
            </RequireAuth>
          }
        />
        <Route
          path="/meetings/:id"
          element={
            <RequireAuth>
              <MeetingDetail />
            </RequireAuth>
          }
        />
        <Route
          path="/decisions"
          element={
            <RequireAuth>
              <Decisions />
            </RequireAuth>
          }
        />
        <Route
          path="/actions"
          element={
            <RequireAuth>
              <ActionsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/archive"
          element={
            <RequireAuth>
              <Archive />
            </RequireAuth>
          }
        />
        <Route
          path="/users"
          element={
            <RequireAdminPage>
              <Users />
            </RequireAdminPage>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ClerkAuthProvider>
  );
}
