import React, { useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';

const BulkListing = () => {
  const [data, setData] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [refNo, setRefNo] = useState('');
  const [paymenttype, setPaymenType] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [status, setStatus] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // First get bulk orders
      const { data: bulkOrders, error: bulkError } = await supabase
        .from('bulkorder')
        .select('*')
        .order('bulkno', { ascending: false });

      if (bulkError) throw bulkError;

      // Then get item IDs and names for each bulk order
      const dataWithItems = await Promise.all(
        bulkOrders.map(async (order) => {
          const { data: items, error: itemsError } = await supabase
            .from('bulkorder_items')
            .select('itemid')
            .eq('bulkno', order.bulkno);

          if (itemsError) throw itemsError;

          // Get item names from inventory table
          const itemIds = items ? items.map(item => item.itemid) : [];
          let itemNames = [];
          
          if (itemIds.length > 0) {
            const { data: inventoryItems, error: inventoryError } = await supabase
              .from('inventory')
              .select('itemid, name')
              .in('itemid', itemIds);

            if (inventoryError) throw inventoryError;

            // Map item names in the same order as item IDs
            itemNames = itemIds.map(id => {
              const inventoryItem = inventoryItems?.find(inv => inv.itemid === id);
              return inventoryItem ? inventoryItem.name : 'N/A';
            });
          }

          return {
            ...order,
            itemids: itemIds.join(', '),
            itemnames: itemNames.join(', ')
          };
        })
      );

      setData(dataWithItems || []);
    } catch (err) {
        alert(err.message);
        window.alert(`Error: ${err.message}`);
    } finally {
        setLoading(false);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);
      let query = supabase.from('bulkorder').select('*');

      if (customerName) query = query.ilike('customername', `%${customerName}%`);
      if (refNo) query = query.ilike('bulkno', `%${refNo}%`);
      if (paymenttype) query = query.ilike('paymenttype', `%${paymenttype}%`);
      if (status) query = query.ilike('status', `%${status}%`);
      if (fromDate) {
        const fromISO = new Date(fromDate).toISOString();
        query = query.gte('date', fromISO);
      }
      if (toDate) {
        const toEndOfDay = new Date(toDate);
        toEndOfDay.setHours(23, 59, 59, 999);
        const toISO = toEndOfDay.toISOString();
        query = query.lte('date', toISO);
      }
      
      const { data: filteredOrders, error } = await query.order('bulkno', { ascending: false });
    
      if (error) throw error;

      // Get item IDs and names for filtered orders
      let dataWithItems = await Promise.all(
        filteredOrders.map(async (order) => {
          const { data: items, error: itemsError } = await supabase
            .from('bulkorder_items')
            .select('itemid')
            .eq('bulkno', order.bulkno);

          if (itemsError) throw itemsError;

          // Get item names from inventory table
          const itemIds = items ? items.map(item => item.itemid) : [];
          let itemNames = [];
          
          if (itemIds.length > 0) {
            const { data: inventoryItems, error: inventoryError } = await supabase
              .from('inventory')
              .select('itemid, name')
              .in('itemid', itemIds);

            if (inventoryError) throw inventoryError;

            // Map item names in the same order as item IDs
            itemNames = itemIds.map(id => {
              const inventoryItem = inventoryItems?.find(inv => inv.itemid === id);
              return inventoryItem ? inventoryItem.name : 'N/A';
            });
          }

          return {
            ...order,
            itemids: itemIds.join(', '),
            itemnames: itemNames.join(', ')
          };
        })
      );

      // Filter by item search if provided
      if (itemSearch) {
        dataWithItems = dataWithItems.filter(order => 
          order.itemids.toLowerCase().includes(itemSearch.toLowerCase())
        );
      }

      setData(dataWithItems || []);
      setCurrentPage(1);
    } catch (err) {
      alert(err.message);
      window.alert(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setCustomerName('');
    setRefNo('');
    setPaymenType('');
    setFromDate('');
    setToDate('');
    setItemSearch('');
    setStatus('');
    fetchData();
  };

  useEffect(() => {
    const handleMessage = (event) => {
      if (event.data?.selectedItem) {
        setItemSearch(event.data.selectedItem);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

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
      {/* Search Section */}
      <section className="bg-white shadow rounded mb-6">
        <div className="border-b bg-yellow-50 p-4">
          <h2 className="text-xl font-bold text-yellow-700">Filter By</h2>
        </div>
        <form onSubmit={handleSearch}>
          <div className="py-5 px-10 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-2 text-sm">
            <div className="flex items-center">
              <label className="w-36 font-semibold text-gray-600">Customer Name</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="border flex-1 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
              />
            </div>

            <div className="flex items-center">
              <label className="w-36 font-semibold text-gray-600">Bulk No</label>
              <input
                type="text"
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                className="border flex-1 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
              />
            </div>

            <div className="flex items-center">
              <label className="w-36 font-semibold text-gray-600">Payment Type</label>
              <select
                value={paymenttype}
                onChange={(e) => setPaymenType(e.target.value)}
                className="border flex-1 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
              >
                <option value="">[Please select]</option>
                <option value="CASH">CASH</option>
                <option value="CARD">CARD</option>
                <option value="QR TRANSFER">QR TRANSFER</option>
              </select>
            </div>

            <div className="flex items-center">
              <label className="w-36 font-semibold text-gray-600">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="border flex-1 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
              >
                <option value="">[Please select]</option>
                <option value="open">OPEN</option>
                <option value="closed">CLOSED</option>
                <option value="pending">PENDING</option>
                <option value="cancelled">CANCELLED</option>
              </select>
            </div>

            <div className="flex items-center space-x-6">
              <div className="flex items-center space-x-3">
                <label className="w-24 font-semibold text-gray-600">Date From</label>
                <input
                  type="datetime-local"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="border w-40 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                />
              </div>
              <div className="flex items-center space-x-3">
                <label className="w-16 font-semibold text-gray-600">Date To</label>
                <input
                  type="datetime-local"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="border w-40 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                />
              </div>
            </div>

            <div className="flex items-center">
              <label className="w-36 font-semibold text-gray-600">Item ID</label>
              <div className="flex flex-1 space-x-2">
                <input
                  className="border w-60 border-gray-300 rounded px-3 py-2 focus:outline-none text-xs bg-gray-50 uppercase"
                  type="text"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  readOnly
                />
                <div
                  onClick={handleSearchClick}
                  className="border w-10 h-8 border-gray-300 rounded flex items-center justify-center py-1 px-2 cursor-pointer hover:bg-gray-100 duration-200"
                >
                  <Search size={18} />
                </div>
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

      {/* Results Table */}
      <section className="shadow rounded bg-white p-6">
        <h2 className="text-lg font-semibold text-gray-700 mb-4">Bulk Order History</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full border table-fixed">
            <thead>
              <tr className="bg-yellow-600 text-white text-sm">
                <th className="p-1 border w-[10px] text-center font-semibold">No</th>
                <th className="border w-[90px] text-center font-semibold">Date</th>
                <th className="p-2 border w-[60px] font-semibold">Bulk No</th>
                <th className="p-2 border w-[150px] font-semibold">Customer Name</th>
                <th className="p-2 border w-[150px] font-semibold">Item IDs</th>
                <th className="p-2 border w-[200px] font-semibold">Item Name</th>
                <th className="p-2 border w-[120px] font-semibold">Payment Type</th>
                <th className="p-2 border w-[120px] font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="text-gray-600 text-[13.5px]">
              {loading ? (
                <tr>
                  <td colSpan="8" className="p-4 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : currentData.length > 0 ? (
                currentData.map((item, index) => (
                  <tr
                    key={item.bulkno}
                    className={
                      item.status === 'closed'
                        ? 'bg-green-100 text-green-800'
                        : item.status === 'pending' 
                        ? 'bg-pink-100 text-pink-800'
                        : item.status === 'cancelled'
                        ? 'bg-red-100 text-red-600 '
                        : 'bg-yellow-100 text-yellow-800' 
                    }
                  >
                    <td className="px-1 pb-2 pt-2 border align-top text-center break-words whitespace-normal">
                      {startIndex + index + 1}
                    </td>
                    <td className="pt-2 pb-2 border align-top text-center break-words whitespace-normal uppercase">
                      {item.date
                        ? new Date(item.date)
                            .toLocaleString('en-GB', {
                              day: '2-digit',
                              month: '2-digit',
                              year: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: true
                            })
                            .replace(',', '')
                        : '-'}
                    </td>
                    <td className="pt-2 pb-2 px-5 border text-center align-top uppercase">
                      <Link
                        to={`/bulkorder/bulkorderDetails?bulkNo=${item.bulkno}`}
                        className="text-blue-500 underline hover:text-blue-700"
                      >
                        {item.bulkno || '-'}
                      </Link>
                    </td>
                    <td className="pt-2 pb-2 px-1 border align-top text-center uppercase">{item.customername}</td>
                    <td className="pt-2 pb-2 px-1 border align-top text-center uppercase">{item.itemids || 'N/A'}</td>
                    <td className="pt-2 pb-2 px-1 border align-top text-center uppercase">{item.itemnames || 'N/A'}</td>
                    <td className="pt-2 pb-2 px-1 border align-top text-center uppercase">{item.paymenttype || '-'}</td>
                    <td className="pt-2 pb-2 px-1 border align-top text-center uppercase">
                      {item.status}
                      <h1>({item.employeecreated})</h1>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="text-center p-4 text-gray-500">
                    No bulk orders found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mt-4 flex justify-between text-sm text-gray-600">
          <span>
            Showing {startEntry} to {endEntry} of {data.length} entries
          </span>
          <div className="space-x-2">
            {currentPage > 1 && (
              <button
                onClick={() => setCurrentPage((p) => p - 1)}
                className="bg-gray-700 text-white px-3 py-1 rounded hover:bg-gray-800"
              >
                Back
              </button>
            )}
            {currentPage < totalPages && (
              <button
                onClick={() => setCurrentPage((p) => p + 1)}
                className="bg-gray-700 text-white px-3 py-1 rounded hover:bg-gray-800"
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

export default BulkListing;
