import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Home, HandCoins, Calendar, Layers, FileText, History, Package, ChevronDown, ChevronRight, CalendarSync, LogOut, Plus, Search, DollarSign, UsersRound } from 'lucide-react';

// Import your logo - update the path as needed
import logo from '../components/assets/logo-transparent.png'; // Adjust path as needed
import { UserAuth } from '../context/AuthContext';

const NavBar = () => {
  const { userData, signOut } = UserAuth();
  const navigate = useNavigate();

  const handleSignOut = async (e) => {
    e.preventDefault()
    try {
      await signOut()
      navigate('/')
    } catch (err) {
      console.error(err);
    }
  };

  const location = useLocation();
  const isBookingPage = location.pathname.startsWith("/booking");
  const isTransactionPage = location.pathname.startsWith("/transaction");
  const isInventoryPage = location.pathname.startsWith("/inventory");
  const isPurchasePage = location.pathname.startsWith("/purchase");
  const isBulkOrderPage = location.pathname.startsWith("/bulk-order");

  const [inventoryOpen, setInventoryOpen] = useState(isInventoryPage);
  const [bookingOpen, setBookingOpen] = useState(isBookingPage);
  const [transactionOpen, setTransactionOpen] = useState(isTransactionPage);
  const [purchaseOpen, setPurchaseOpen] = useState(isPurchasePage);
  const [bulkOrderOpen, setBulkOrderOpen] = useState(isBulkOrderPage);

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Fixed-height sidebar with scrollable content */}
      <aside className="w-64 h-full bg-gray-900 text-white flex flex-col fixed left-0 top-0 z-10">
        {/* Logo Header Section */}
        <div className="bg-gradient-to-r from-blue-950 to-blue-900 px-4 pb-4 flex flex-col items-center">
          <img src={logo} alt="Pertukangan Emas Aliff Logo" className="w-36 my-4" />
          <h2 className="text-base font-medium text-center text-gray-100 uppercase">
            {userData ? (
              <p>Welcome, {userData.username}</p>
            ) : (
              <p>Loading...</p>
            )}
          </h2>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          <nav className="px-2 py-3 space-y-2 text-sm">
            <NavLink to="/dashboard" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
              <Home size={18} className="mr-3 " />
              <span>Dashboard</span>
            </NavLink>
                        
            <div className="mt-1">
              <button 
                onClick={() => setBookingOpen(!bookingOpen)}
                className="w-full flex items-center justify-between px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out group"
              >
                <div className="flex items-center">
                  <Calendar size={18} className="mr-3 " />
                  <span>Booking</span>
                </div>
                {bookingOpen || isBookingPage ? 
                  <ChevronDown size={16} /> : 
                  <ChevronRight size={16}/>
                }
              </button>
              
              {(bookingOpen || isBookingPage) && (
                <div className="ml-2 mt-1 border-l border-gray-700 pl-2 space-y-1">
                  <NavLink to="/booking/bookingListing" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
                    <FileText size={16} className="mr-3" />
                    <span>Booking Listing</span>
                  </NavLink>
                  <NavLink to="/booking/bookingHistory" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
                    <History size={16} className="mr-3" />
                    <span>Booking History</span>
                  </NavLink>
                  <NavLink to="/booking/addBooking" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
                    <Plus size={16} className="mr-3" />
                    <span>Add Booking</span>
                  </NavLink>
                </div>
              )}
            </div>
            
            <div className="mt-1">
              <button 
                onClick={() => setTransactionOpen(!transactionOpen)}
                className="w-full flex items-center justify-between px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out group"
              >
                <div className="flex items-center">
                  <FileText size={18} className="mr-3" />
                  <span>Transactions</span>
                </div>
                {transactionOpen || isTransactionPage ? 
                  <ChevronDown size={16} /> : 
                  <ChevronRight size={16} />
                }
              </button>
              
              {(transactionOpen || isTransactionPage) && (
                <div className="ml-2 mt-1 border-l border-gray-700 pl-2 space-y-1">
                  <NavLink to="/transaction/transactionListing" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
                    <History size={16} className="mr-3" />
                    <span>Transaction History</span>
                  </NavLink>
                  <NavLink to="/transaction/installmentsListing" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
                    <CalendarSync size={16} className="mr-3" />
                    <span>Installments</span>
                  </NavLink>
                  <NavLink to="/transaction/addTransaction" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
                    <Plus size={16} className="mr-3" />
                    <span>Add Transaction</span>
                  </NavLink>
                </div>
              )}
            </div>
            <div className="mt-1">
              <button 
                onClick={() => setBulkOrderOpen(!bulkOrderOpen)}
                className="w-full flex items-center justify-between px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out group"
              >
                <div className="flex items-center">
                  <Layers size={18} className="mr-3" />
                  <span>Bulk Order</span>
                </div>
                {bulkOrderOpen || isBulkOrderPage ? 
                  <ChevronDown size={16} /> : 
                  <ChevronRight size={16} />
                }
              </button>
              
              {(bulkOrderOpen || isBulkOrderPage) && (
                <div className="ml-2 mt-1 border-l border-gray-700 pl-2 space-y-1">
                  <NavLink to="/bulkorder/bulkorderListing" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
                    <History size={16} className="mr-3" />
                    <span>Bulk Order History</span>
                  </NavLink>
                  <NavLink to="/bulkorder/addBulkOrder" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
                    <Plus size={16} className="mr-3" />
                    <span>Add Bulk Order</span>
                  </NavLink>
                </div>
              )}
            </div>


            
            <div className="mt-1">
              <button 
                onClick={() => setPurchaseOpen(!purchaseOpen)}
                className="w-full flex items-center justify-between px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out group"
              >
                <div className="flex items-center">
                  <DollarSign size={18} className="mr-3 " />
                  <span>Gold Purchase</span>
                </div>
                {purchaseOpen || isPurchasePage ? 
                  <ChevronDown size={16} /> : 
                  <ChevronRight size={16} />
                }
              </button>
              
              {(purchaseOpen || isPurchasePage) && (
                <div className="ml-2 mt-1 border-l border-gray-700 pl-2 space-y-1">
                  <NavLink to="/purchase/purchaseListing" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
                    <History size={16} className="mr-3"  />
                    <span>Purchase History</span>
                  </NavLink>
                  <NavLink to="/purchase/addPurchase" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
                    <Plus size={16} className="mr-3" />
                    <span>Add Purchase</span>
                  </NavLink>
                </div>
              )}
            </div>

            
            <div className="mt-1">
              <button 
                onClick={() => setInventoryOpen(!inventoryOpen)}
                className="w-full flex items-center justify-between px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out group"
              >
                <div className="flex items-center">
                  <Package size={18} className="mr-3" />
                  <span>Inventory</span>
                </div>
                {inventoryOpen || isInventoryPage ? 
                  <ChevronDown size={16} /> : 
                  <ChevronRight size={16} />
                }
              </button>
              
              {(inventoryOpen || isInventoryPage) && (
                <div className="ml-2 mt-1 border-l border-gray-700 pl-2 space-y-1">
                  <NavLink to="/inventory/itemListing" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
                    <Search size={16} className="mr-3" />
                    <span>Search Item</span>
                  </NavLink>
                  <NavLink to="/inventory/addItem" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
                    <Plus size={16} className="mr-3" />
                    <span>Add Item</span>
                  </NavLink>
                </div>
              )}
            </div>

            <NavLink to="/finance" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
              <HandCoins size={18} className="mr-3 " />
              <span>Finance</span>
            </NavLink>

            { userData ? (
                userData.role.toLowerCase() === 'admin' ? (
                  <NavLink to="/employee/employeeListing" className={({isActive}) => isActive ? "flex items-center px-3 py-2 text-white bg-yellow-800 rounded" : "flex items-center px-3 py-2 text-gray-300 rounded hover:bg-yellow-800 hover:text-white duration-100 ease-in-out"}>
                    <UsersRound size={18} className="mr-3 " />
                    <span>Employees</span>
                  </NavLink>
                ) : (
                  <NavLink to="/employee/employeeListing" className="hidden">
                    <UsersRound size={18} className="mr-3 " />
                    <span>Employees</span>
                  </NavLink>
                )
              ) : null 
            }

            

          </nav>
        </div>

        
        <button onClick={handleSignOut} className="flex items-center px-6 py-4 text-gray-100 hover:bg-yellow-800 duration-100 ease-in-out group text-sm border-t border-gray-800">
          <LogOut size={18} className="mr-3 text-gray-400 group-hover:text-white" />
          <span>Log out</span>
        </button>
      </aside>

      {/* Main content area with left margin to account for fixed sidebar */}
      <div className="ml-64 w-full min-h-screen bg-gray-100">
        {/* This is where your page content will go */}
      </div>
    </div>
  );
};

export default NavBar;