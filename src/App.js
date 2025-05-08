import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import PrintBooking from "./components/PrintBooking";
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
      </Routes>
    </BrowserRouter>
  );
}

export default App;
