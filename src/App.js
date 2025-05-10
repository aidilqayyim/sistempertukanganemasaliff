import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import PrintBooking from "./components/PrintBooking-1";
import PrintBooking2 from "./components/PrintBooking-2";
import PrintBooking3 from "./components/PrintBooking-3";
import PrintTransaction from "./components/PrintTransaction";
import PrintPurchase from "./components/PrintPurchase";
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
          path="/printBooking-2"
          element={
            <PrintBooking2 />
          }
        />
        <Route 
          path="/printBooking-3"
          element={
            <PrintBooking3 />
          }
        />
        <Route 
          path="/printTransaction"
          element={
            <PrintTransaction />
          }
        />
        <Route 
          path="/printPurchase"
          element={
            <PrintPurchase />
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
