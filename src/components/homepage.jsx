import React from "react";
import { UserAuth } from "../context/AuthContext";

const App = () => {
  return (
    <div className="flex">
      {/* Main content */}
      <main className="flex-1">
        {/* Top Header */}
        <header className="bg-white shadow p-4 mb-6 rounded-sm">
          <h1 className="text-2xl font-bold text-yellow-700">Dashboard</h1>
          <p className="text-sm text-gray-500">Welcome to the Jewellery Shop Management System</p>
        </header>
        
      </main>
    </div>
  );
};

export default App;
