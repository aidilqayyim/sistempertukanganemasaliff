import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import PrintBooking from "./components/printBooking";
import Homepage from "./components/homepage";
import '../src/index.css'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route 
          path="/printBooking"
          element={
            <PrintBooking />
          }
        />
        <Route 
          path="/homepage"
          element={
            <Homepage />
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
