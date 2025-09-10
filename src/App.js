import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "../src/context/ProtectedRoute";
import PrintBooking from "./components/booking/PrintBooking-1";
import PrintBooking2 from "./components/booking/PrintBooking-2";
import PrintBooking3 from "./components/booking/PrintBooking-3";
import PrintTransaction from "./components/transaction/PrintTransaction";
import PrintPurchase from "./components/purchase/PrintPurchase";
import Homepage from "./components/homepage";
import '../src/index.css'
import Layout from "./components/Layout";
import BookingListing from "./components/booking/BookingListing";
import AddBooking from "./components/booking/AddBooking";
import TransactionListing from "./components/transaction/TransactionListing";
import AddTransaction from "./components/transaction/AddTransaction";
import PurchaseListing from "./components/purchase/PurchaseListing";
import AddPurchase from "./components/purchase/AddPurchase";
import ItemListing from "./components/inventory/ItemListing";
import AddItem from "./components/inventory/AddItem";
import LogIn from "./components/LogIn";
import EmployeeListing from "./components/employees/EmployeeListing";
import BookingDetails from "./components/booking/BookingDetails";
import BookingHistory from "./components/booking/BookingHistory";
import ItemDetails from "./components/inventory/ItemDetails";
import ItemPopup from "./components/inventory/ItemPopup";
import TransactionDetails from "./components/transaction/TransactionDetails";
import PurchaseDetails from "./components/purchase/PurchaseDetails";
import BookingInvoice1 from "./components/booking/PrintBooking-1";
import BookingInvoice2 from "./components/booking/PrintBooking-2";
import BookingInvoice3 from "./components/booking/PrintBooking-3";
import Finance from "./components/print/Finance";
import PrintFinance from "./components/print/PrintFinance";
import InstallmentsListing from "./components/transaction/InstallmentsListing";
import InstallmentDetails from "./components/transaction/InstallmentsDetails";

function App() {
  return (
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LogIn />} />

          
          <Route path="/booking/printBooking-1" element={<PrintBooking />} />
          <Route path="/booking/printBooking-2" element={<PrintBooking2 />}/>
          <Route path="/booking/printBooking-3" element={<PrintBooking3 />}/>
          <Route path="/transaction/printTransaction" element={<PrintTransaction />}/>
          <Route path="/purchase/printPurchase" element={<PrintPurchase />}/>
          <Route path="/inventory/itemPopup" element={<ItemPopup />}/>
          <Route path="/finance/print" element={<PrintFinance />}/>
          <Route path="/booking/bookingDetails/printBooking1" element={<BookingInvoice1 />}/>
          <Route path="/booking/bookingDetails/printBooking2" element={<BookingInvoice2 />}/>
          <Route path="/booking/bookingDetails/printBooking3" element={<BookingInvoice3 />}/>
          <Route element={<Layout />}>
            <Route path="/dashboard"element={<ProtectedRoute><Homepage /></ProtectedRoute>}/>
            <Route path="/booking/bookingListing" element={<ProtectedRoute><BookingListing /></ProtectedRoute>}/>
            <Route path="/booking/bookingDetails" element={<ProtectedRoute><BookingDetails /></ProtectedRoute>} />
            <Route path="/booking/bookingHistory" element={<ProtectedRoute><BookingHistory /></ProtectedRoute>} />
            <Route path="/booking/addBooking" element={<ProtectedRoute><AddBooking /></ProtectedRoute>}/>
            <Route path="/transaction/transactionListing" element={<ProtectedRoute><TransactionListing /></ProtectedRoute>}/>
            <Route path="/transaction/transactionDetails" element={<ProtectedRoute><TransactionDetails /></ProtectedRoute>}/>
            <Route path="/transaction/installmentsListing" element={<ProtectedRoute><InstallmentsListing /></ProtectedRoute>}/>
            <Route path="/transaction/installmentsDetails" element={<ProtectedRoute><InstallmentDetails /></ProtectedRoute>}/>
            <Route path="/transaction/addTransaction" element={<ProtectedRoute><AddTransaction /></ProtectedRoute>}/>
            <Route path="/purchase/purchaseListing" element={<ProtectedRoute><PurchaseListing /></ProtectedRoute>}/>
            <Route path="/purchase/purchaseDetails" element={<ProtectedRoute><PurchaseDetails /></ProtectedRoute>}/>
            <Route path="/purchase/addPurchase" element={<ProtectedRoute><AddPurchase/></ProtectedRoute>}/>
            <Route path="/inventory/itemListing" element={<ProtectedRoute><ItemListing /></ProtectedRoute>}/>
            <Route path="/inventory/itemDetails" element={<ProtectedRoute><ItemDetails /></ProtectedRoute>}/>
            <Route path="/inventory/addItem" element={<ProtectedRoute><AddItem /></ProtectedRoute>}/>
            <Route path="/finance" element={<ProtectedRoute><Finance /></ProtectedRoute>}/>
            <Route path="/employee/employeeListing" element={<ProtectedRoute><EmployeeListing /></ProtectedRoute>} />
          </Route>
        </Routes>
      </BrowserRouter>
  );
}

export default App;
