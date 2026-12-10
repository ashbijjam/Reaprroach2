import React from "react";
import { useNavigate } from "react-router-dom";
import { CreateCaseFormCard } from "../components/CreateCaseFormCard";

export const ReportItemPage: React.FC = () => {
  const navigate = useNavigate();
  return (
    <div className="max-w-xl mx-auto">
      <CreateCaseFormCard
        onClose={() => navigate("/")}
        onCreated={() => navigate("/matches")}
      />
    </div>
  );
};
