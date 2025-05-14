import React, { useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import { Link } from 'react-router-dom';

const BookingHistory = () => {
  const [data, setData] = useState([]);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data, error } = await supabase
          .from('booking')
          .select('*, inventory(*)')
          .order('pickupdate', { ascending: false });

        if (error) throw error;
        setData(data || []);
      } catch (err) {
        setError(err.message);
        window.alert(`Error: ${err.message}`);
      }
    };

    fetchData();
  }, []);

  const handleNextPage = () => {
    if (currentPage < Math.ceil(data.length / itemsPerPage)) {
      setCurrentPage(prev => prev + 1);
    }
  };

  const handlePreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(prev => prev - 1);
    }
  };

  const handleSearch = () => {
    // Implement search functionality
  };

  const handleReset = () => {
    // Implement reset functionality
  };

  const formatDate = (dateString) => {
    return dateString;
  };

  // Pagination logic
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentData = data.slice(startIndex, startIndex + itemsPerPage);
  const totalPages = Math.ceil(data.length / itemsPerPage);

  return (
    <div>
      {/* Search Criteria */}
      <section className="bg-white shadow rounded mb-6">
        <div className="border-b bg-yellow-50 p-4">
          <h2 className="text-xl font-bold text-yellow-700">Filter By</h2>
        </div>

        <div className="flex gap-4 p-6">
          <button 
            onClick={handleSearch}
            className="bg-yellow-600 text-white px-4 py-2 rounded hover:bg-yellow-700 transition duration-200">
            Search
          </button>
          <button 
            onClick={handleReset}
            className="bg-red-800 text-white px-4 py-2 rounded hover:bg-red-900 transition duration-200">
            Reset
          </button>
        </div>
      </section>

      {/* Booking Listing Table */}
      <section className="shadow rounded bg-white p-6">
        <h2 className="text-lg font-semibold text-gray-700 mb-4">Booking History</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full table-fixed border">
            <thead>
              <tr className="bg-yellow-600 text-white text-sm">
                <th className="p-1 border w-[10px] text-center font-semibold">No</th>
                <th className="p-2 border w-[80px] text-center font-semibold">Booking ID</th>
                <th className="p-2 border w-[150px] text-center font-semibold">Customer Name</th>
                <th className="p-2 border w-[150px] text-center font-semibold">Item</th>
                <th className="p-2 border w-[210px] text-center font-semibold">Description</th>
                <th className="p-2 border w-[80px] text-center font-semibold">Drop Date</th>
                <th className="p-2 border w-[80px] text-center font-semibold">Pickup Date</th>
                <th className="p-2 border w-[80px] text-center font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="text-gray-600">
              {currentData.length > 0 ? (
                currentData.map((item, index) => (
                  <tr 
                    key={item.bookno} 
                    className={`text-[14px] uppercase hover:bg-gray-200 duration-200 ${index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'}`}
                  >
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{startIndex + index + 1}</td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">
                      <Link to={`/booking/bookingDetails?bookingNo=${item.bookno}`} className="text-blue-500 hover:text-blue-700 underline">
                        {item.bookno}
                      </Link>
                    </td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{item.customername}</td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{item.inventory?.name || 'N/A'}</td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{item.description}</td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{formatDate(item.dropdate)}</td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{formatDate(item.pickupdate)}</td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{item.status}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="p-4 text-center text-gray-500">
                    No bookings found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="mt-2 flex justify-end items-center space-x-1">
          {currentPage > 1 ? (
            <button
              onClick={handlePreviousPage}
              className="bg-gray-700 text-white px-3 py-1 rounded hover:bg-gray-800 transition duration-200 text-sm"
            >
              Back
            </button>
          ) : <div />}

          {currentPage < totalPages && (
            <button
              onClick={handleNextPage}
              className="bg-gray-700 text-white px-3 py-1 rounded hover:bg-gray-800 transition duration-200 text-sm"
            >
              Next
            </button>
          )}
        </div>
      </section>
    </div>
  );
};

export default BookingHistory;
