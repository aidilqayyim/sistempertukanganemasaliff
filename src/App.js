import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import PrintBooking from "./components/PrintBooking-1";
import PrintBooking2 from "./components/PrintBooking-2";
import PrintBooking3 from "./components/PrintBooking-3";
import Homepage from "./components/homepage";
import '../src/index.css'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route 
          path="/printBooking-1"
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
