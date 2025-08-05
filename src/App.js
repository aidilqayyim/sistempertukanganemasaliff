import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import PrintBooking from "./components/booking/PrintBooking-1";
import PrintBooking2 from "./components/booking/PrintBooking-2";
import PrintBooking3 from "./components/booking/PrintBooking-3";
import PrintTransaction from "./components/transaction/PrintTransaction";
import PrintPurchase from "./components/purchase/PrintPurchase";
import Homepage from "./components/homepage";
import '../src/index.css'
import Layout from "./components/Layout";
import SetPrice from "./components/SetPrice";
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
          <Route element={<Layout />}>
            <Route path="/dashboard"element={<Homepage />}/>
            <Route path="/booking/bookingListing" element={<BookingListing />}/>
            <Route path="/booking/bookingDetails" element={<BookingDetails />} />
            <Route path="/booking/bookingDetails/printBooking1" element={<BookingInvoice1 />}/>
            <Route path="/booking/bookingDetails/printBooking2" element={<BookingInvoice2 />}/>
            <Route path="/booking/bookingDetails/printBooking3" element={<BookingInvoice3 />}/>
            <Route path="/booking/bookingHistory" element={<BookingHistory />} />
            <Route path="/booking/addBooking" element={<AddBooking />}/>
            <Route path="/transaction/transactionListing" element={<TransactionListing />}/>
            <Route path="/transaction/transactionDetails" element={<TransactionDetails />}/>
            <Route path="/transaction/addTransaction" element={<AddTransaction />}/>
            <Route path="/purchase/purchaseListing" element={<PurchaseListing />}/>
            <Route path="/purchase/purchaseDetails" element={<PurchaseDetails />}/>
            <Route path="/purchase/addPurchase" element={<AddPurchase/>}/>
            <Route path="/inventory/itemListing" element={<ItemListing />}/>
            <Route path="/inventory/itemDetails" element={<ItemDetails />}/>
            <Route path="/inventory/addItem" element={<AddItem />}/>
            <Route path="/finance" element={<Finance />}/>
            <Route path="/employee/employeeListing" element={<EmployeeListing />} />
          </Route>
        </Routes>
      </BrowserRouter>
  );
}

export default App;
