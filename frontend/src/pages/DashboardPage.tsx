import React from "react";
import { CreateCaseFormCard } from "../components/CreateCaseFormCard";

export const DashboardPage: React.FC = () => {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center pt-1">
        <h1 className="font-quinia text-4xl sm:text-5xl tracking-wide text-[#1E1C1A]">
          ReFound
        </h1>
      </div>

      <CreateCaseFormCard />
    </div>
  );
};
