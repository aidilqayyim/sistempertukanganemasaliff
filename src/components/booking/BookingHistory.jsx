import React, { useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import { Link } from 'react-router-dom';
import { Search, ChevronDown } from 'lucide-react';

const BookingHistory = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [dropDate, setDropDate] = useState('');
  const [bookingId, setBookingId] = useState('');
  const [pickupDate, setPickupDate] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [status, setStatus] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        // Fetch all bookings
        const { data: bookings, error: bookingError } = await supabase
          .from('booking')
          .select('*')
          .order('bookno', { ascending: false });

        if (bookingError) throw bookingError;

        // Fetch all booking_items for these bookings, including inventory name
        const booknos = (bookings || []).map(b => b.bookno);
        let itemsMap = {};
        let namesMap = {};
        if (booknos.length > 0) {
          const { data: bookingItems, error: itemsError } = await supabase
            .from('booking_items')
            .select('bookno, itemid, inventory(name)')
            .in('bookno', booknos);
          if (itemsError) throw itemsError;
          // Map bookno to array of itemids and names
          itemsMap = (bookingItems || []).reduce((acc, cur) => {
            if (!acc[cur.bookno]) acc[cur.bookno] = [];
            acc[cur.bookno].push(cur.itemid);
            return acc;
          }, {});
          namesMap = (bookingItems || []).reduce((acc, cur) => {
            if (!acc[cur.bookno]) acc[cur.bookno] = [];
            acc[cur.bookno].push(cur.inventory?.name || 'N/A');
            return acc;
          }, {});
        }

        // Attach itemids and itemnames as comma-separated string to each booking
        const bookingsWithItems = (bookings || []).map(b => ({
          ...b,
          itemids: itemsMap[b.bookno] ? itemsMap[b.bookno].join(', ') : '',
          itemnames: namesMap[b.bookno] ? namesMap[b.bookno].join(', ') : ''
        }));
        setData(bookingsWithItems);
      } catch (err) {
        window.alert(`Error: ${err.message}`);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Listen for selected item
  useEffect(() => {
    const handleMessage = (event) => {
      if (event.data?.selectedItem) {
        setItemSearch(event.data.selectedItem);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleSearch = async (e) => {
   e.preventDefault();

    try {
      setLoading(true); // Set loading to true before fetching
      let query = supabase.from('booking').select('*');

      // Apply filters only if input is filled
      if (customerName.trim() !== '') {
        query = query.ilike('customername', `%${customerName}%`);
      }
      if (bookingId.trim() !== '') {
        query = query.ilike('bookno', `%${bookingId}%`);
      }
      if (dropDate !== '') {
        query = query.eq('dropdate', dropDate);
      }
      if (pickupDate !== '') {
        query = query.eq('pickupdate', pickupDate);
      }
      if (status.trim() !== '') {
        query = query.ilike('status', `%${status}%`);
      }

      if (itemSearch.trim() !== '') {
        // Find booknos in booking_items where itemid matches
        const { data: bookingItems, error: itemsError } = await supabase
          .from('booking_items')
          .select('bookno')
          .ilike('itemid', `%${itemSearch}%`);
        if (itemsError) throw itemsError;
        const booknos = (bookingItems || []).map(bi => bi.bookno);
        if (booknos.length === 0) {
          setData([]);
          setLoading(false);
          return;
        }
        query = query.in('bookno', booknos);
      }

      const { data: filteredData, error } = await query.order('bookno', { ascending: false });

      if (error) throw error;
      // Attach itemids and itemnames as in initial fetch
      const booknos = (filteredData || []).map(b => b.bookno);
      let itemsMap = {};
      let namesMap = {};
      if (booknos.length > 0) {
        const { data: bookingItems, error: itemsError } = await supabase
          .from('booking_items')
          .select('bookno, itemid, inventory(name)')
          .in('bookno', booknos);
        if (itemsError) throw itemsError;
        itemsMap = (bookingItems || []).reduce((acc, cur) => {
          if (!acc[cur.bookno]) acc[cur.bookno] = [];
          acc[cur.bookno].push(cur.itemid);
          return acc;
        }, {});
        namesMap = (bookingItems || []).reduce((acc, cur) => {
          if (!acc[cur.bookno]) acc[cur.bookno] = [];
          acc[cur.bookno].push(cur.inventory?.name || 'N/A');
          return acc;
        }, {});
      }
      const bookingsWithItems = (filteredData || []).map(b => ({
        ...b,
        itemids: itemsMap[b.bookno] ? itemsMap[b.bookno].join(', ') : '',
        itemnames: namesMap[b.bookno] ? namesMap[b.bookno].join(', ') : ''
      }));
      setData(bookingsWithItems);
    } catch (err) {
      window.alert(`Error: ${err.message}`);
    } finally {
      setLoading(false); // Set loading to false after fetching
    }
  };

  const handleReset = () => {
    setCustomerName('');
    setDropDate('');
    setPickupDate('');
    setBookingId('');
    setItemSearch('');
    setStatus('');
  };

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


  const handleSearchClick = () => {
    window.open(
      '/inventory/itemPopup',
      'SearchPopup',
      'width=800,height=600,resizable=yes,scrollbars=yes'
    );
  };

  const totalPages = Math.ceil(data.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentData = data.slice(startIndex, startIndex + itemsPerPage);
  const startEntry = data.length === 0 ? 0 : startIndex + 1;
  const endEntry = Math.min(startIndex + itemsPerPage, data.length);

  return (
    <div>
      {/* Search Criteria */}
      <section className="bg-white shadow rounded mb-6">
        <div className="border-b bg-yellow-50 p-4">
          <h2 className="text-xl font-bold text-yellow-700">Filter By</h2>
        </div>
          <form onSubmit={handleSearch}>
            <div className="py-5 px-10 grid grid-cols-2 gap-x-10 gap-y-2 text-[13.5px]">
              {/* Column 1 */}
              <div className="flex flex-row space-x-10 items-center">
                <label className="w-32 font-semibold text-gray-600 mb-1">Customer Name</label>
                <input
                  onChange={(e) => setCustomerName(e.target.value)}
                  value={customerName}
                  className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none uppercase bg-gray-50"
                  type="text"
                />
              </div>
              <div className="flex flex-row space-x-10 items-center">
                <label className="w-32 font-semibold text-gray-600 mb-1">Drop Date</label>
                <input
                  onChange={(e) => setDropDate(e.target.value)}
                  value={dropDate}
                  className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                  type="date"
                />
              </div>
              <div className="flex flex-row space-x-10 items-center">
                <label className="w-32 font-semibold text-gray-600 mb-1">Booking ID</label>
                <input
                  onChange={(e) => setBookingId(e.target.value)}
                  value={bookingId}
                  className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                  type="text"
                />
              </div>
              <div className="flex flex-row space-x-10 items-center">
                <label className="w-32 font-semibold text-gray-600 mb-1">Pickup Date</label>
                <input
                  onChange={(e) => setPickupDate(e.target.value)}
                  value={pickupDate}
                  className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                  type="date"
                />
              </div>
              <div className="flex flex-row space-x-10 items-center">
                <label className="w-32 font-semibold text-gray-600 mb-1">Item</label>
                <div className='flex space-x-2'>
                  <input
                    className="border w-[250px] h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs bg-gray-50 uppercase"
                    type="text"
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    readOnly
                  />
                  <div onClick={handleSearchClick} className='border w-10 h-8 border-gray-300 rounded flex items-center justify-center py-1 px-2 cursor-pointer hover:bg-gray-100 duration-200'>
                    <Search size={18} />
                  </div>
                </div>
              </div>
              <div className="flex flex-row space-x-10 items-center">
                <label className="w-32 font-semibold text-gray-600 mb-1">Status</label>
                <div className=" flex w-auto items-center">
                  <select
                    onChange={(e) => setStatus(e.target.value)}
                    value={status}
                    className="appearance-none border w-[140px] h-auto border-gray-300 rounded px-3 py-2 pr-8 focus:outline-none text-xs bg-gray-50"
                  >
                    <option value="" disabled>
                      [Please select]
                    </option>
                    <option value="open">OPEN</option>
                    <option value="pending">PENDING</option>
                    <option value="closed">CLOSED</option>
                    <option value="cancelled">CANCELLED</option>
                  </select>
                  <ChevronDown
                    size={18}
                    className="pointer-events-none -ml-7 bg-transparent"
                  />
                </div>
              </div>
            </div>
          <div className="flex space-x-2 justify-end pr-10 pb-6">
            <button
              type="submit"
              className="bg-gray-700 text-white px-4 py-2 rounded hover:bg-gray-800 transition duration-200 text-sm"
            >
              Search
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600 transition duration-200 text-sm"
            >
              Reset
            </button>
          </div>
          </form>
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
                <th className="p-2 border w-[150px] text-center font-semibold">Item ID</th>
                <th className="p-2 border w-[150px] text-center font-semibold">Item Name</th>
                <th className="p-2 border w-[150px] text-center font-semibold">Description</th>
                <th className="p-2 border w-[80px] text-center font-semibold">Drop Date</th>
                <th className="p-2 border w-[80px] text-center font-semibold">Pickup Date</th>
                <th className="p-2 border w-[80px] text-center font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="text-gray-600">
              {loading ? ( // Check loading first
                <tr>
                  <td colSpan="8" className="p-4 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : currentData.length > 0 ? (
                currentData.map((item, index) => (
                  <tr 
                    key={item.bookno} 
                    className={`text-[14px] uppercase duration-200 ${item.status === 'closed'
                        ? 'bg-green-100 text-green-800'
                        : item.status === 'pending' 
                        ? 'bg-pink-100 text-pink-800'
                        : item.status === 'cancelled'
                        ? 'bg-red-100 text-red-600 '
                        : 'bg-yellow-100 text-yellow-800'
                      }`} >
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{index + 1}</td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">
                      <Link to={`/booking/bookingDetails?bookingNo=${item.bookno}`} className='text-blue-700 hover:text-blue-900 underline'>
                        {item.bookno}
                      </Link>
                    </td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{item.customername}</td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{item.itemids}</td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{item.itemnames || 'N/A'}</td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{item.description}</td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{item.dropdate}</td>
                    <td className="px-1 py-2 border align-top text-center break-words whitespace-normal">{item.pickupdate}</td>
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
          <div className="mt-2 flex justify-between items-center space-x-1 text-[13px] font-normal text-gray-600">
            <h1>Showing {startEntry} to {endEntry} of {data.length} entries</h1>
            <div className='space-x-1'>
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
          </div>
      </section>
    </div>
  );
};

export default BookingHistory;