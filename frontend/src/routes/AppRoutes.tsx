import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "../components/Layout";
import { CasesPage } from "../pages/CasesPage";
import { ClaimsPage } from "../pages/ClaimsPage";
import { DashboardPage } from "../pages/DashboardPage";
import { MatchesPage } from "../pages/MatchesPage";
import { ReportItemPage } from "../pages/ReportItemPage";

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="report" element={<ReportItemPage />} />
        <Route path="cases" element={<CasesPage />} />
        <Route path="matches" element={<MatchesPage />} />
        <Route path="claims" element={<ClaimsPage />} />
      </Route>
      <Route path="/audit" element={<Navigate to="/" replace />} />
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
