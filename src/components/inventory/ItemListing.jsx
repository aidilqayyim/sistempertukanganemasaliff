import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';

const ItemListing = () => {
  const [data, setData] = useState([]);

  const [loading, setLoading] = useState(true);

  // ✅ Added states for filters
  const [itemId, setItemId] = useState('');
  const [itemName, setItemName] = useState('');
  const [dateCreated, setDateCreated] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');

  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('inventory')
          .select('*')
          .order('status', { ascending: true })
          .order('datecreated', { ascending: false });

        if (error) throw error;
        setData(data || []);
      } catch (err) {
        window.alert(`Error: ${err.message}`);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      let query = supabase.from('inventory').select('*');

      if (itemId.trim() !== '') query = query.ilike('itemid', `%${itemId}%`);
      if (itemName.trim() !== '') query = query.ilike('name', `%${itemName}%`);
      if (dateCreated.trim() !== '') query = query.ilike('datecreated', `%${dateCreated}%`);
      if (type !== '') query = query.ilike('type', `%${type}%`);
      if (status !== '') query = query.ilike('status', `%${status}%`);

      const { data: filteredData, error } = await query.order('datecreated', { ascending: true });

      if (error) throw error;
      setData(filteredData || []);
    } catch (err) {
      window.alert(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setItemId('');
    setItemName('');
    setDateCreated('');
    setType('');
    setStatus('');
    // Re-fetch all data
    supabase
      .from('inventory')
      .select('*')
      .order('status', { ascending: true })
      .order('datecreated', { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          window.alert(`Error: ${error.message}`);
        } else {
          setData(data || []);
        }
      });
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
            {/* Item ID */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Item ID</label>
              <input
                onChange={(e) => setItemId(e.target.value)}
                value={itemId}
                className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none uppercase bg-gray-50"
                type="text"
              />
            </div>

            {/* Date Created */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Date Created</label>
              <input
                onChange={(e) => setDateCreated(e.target.value)}
                value={dateCreated}
                className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                type="datetime-local"
              />
            </div>

            {/* Item Name */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Item Name</label>
              <input
                onChange={(e) => setItemName(e.target.value)}
                value={itemName}
                className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                type="text"
              />
            </div>

            {/* Type */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Type</label>
              <div className="relative">
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="appearance-none border w-[140px] h-auto border-gray-300 rounded px-3 py-2 pr-8 focus:outline-none text-xs bg-gray-50"
                >
                  <option value="">[Please select]</option>
                  <option value="EMAS">EMAS</option>
                  <option value="PERAK">PERAK</option>
                  <option value="SUASA">SUASA</option>
                </select>
                <ChevronDown size={18} className="pointer-events-none absolute top-2.5 right-2 text-gray-500" />
              </div>
            </div>

            {/* Status */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Status</label>
              <div className="relative">
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="appearance-none border w-[140px] h-auto border-gray-300 rounded px-3 py-2 pr-8 focus:outline-none text-xs bg-gray-50"
                >
                  <option value="">[Please select]</option>
                  <option value="available">AVAILABLE</option>
                  <option value="sold">SOLD</option>
                  <option value="cancelled">CANCELLED</option>
                  <option value="lost">LOST</option>
                  <option value="lost (cancelled purchase)">LOST (CANCELLED PURCHASE)</option>
                  <option value="lost (cancelled booking)">LOST (CANCELLED BOOKING)</option>
                </select>
                <ChevronDown size={18} className="pointer-events-none absolute top-2.5 right-2 text-gray-500" />
              </div>
            </div>
          </div>

          {/* Buttons */}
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

      {/* Result Table */}
      <section className="shadow rounded bg-white p-6">
        <h2 className="text-lg font-semibold text-gray-700 mb-4">Recent Item Listing</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full table-auto border">
            <thead>
              <tr className="bg-yellow-600 text-white text-sm">
                <th className="p-2 border w-[130px] font-semibold">Item Code</th>
                <th className="p-2 border w-[250px] font-semibold">Item Name</th>
                <th className="p-2 border w-[120px] font-semibold">Type</th>
                <th className="p-2 border w-[100px] font-semibold">Weight (g)</th>
                <th className="p-2 border w-[80px] font-semibold">Purity</th>
                <th className="p-2 border w-[180px] font-semibold">Date Created</th>
                <th className="p-2 border w-[150px] font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="text-gray-600">
              {loading ? (
                <tr>
                  <td colSpan="8" className="p-4 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : currentData.length > 0 ? (
                currentData.map((item, index) => {
                  return (
                    <tr
                      key={item.itemid}
                      className={`text-sm hover:bg-gray-200 duration-200 ${item.status === 'lost' ? 'bg-red-100 text-red-600 hover:bg-red-200 duration-200' : ''} ${index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'} ${item.status === 'lost (cancelled purchase)' ? 'bg-red-100 text-red-600 hover:bg-red-200 duration-200' : item.status === 'lost (cancelled booking)' ? 'bg-red-100 text-red-600 hover:bg-red-200 duration-200' : '' } `}
                    >
                      <td className="p-2 border text-center">
                        <Link to={`/inventory/itemDetails?ItemID=${item.itemid}`} className="text-blue-500 hover:text-blue-700 underline uppercase">
                          {item.itemid}
                        </Link>
                      </td>
                      <td className="px-2 py-2 border text-center uppercase">{item.name}</td>
                      <td className="px-2 py-2 border text-center uppercase">{item.type}</td>
                      <td className="px-2 py-2 border text-center uppercase">{item.weight}</td>
                      <td className="px-2 py-2 border text-center uppercase">{item.purity}</td>
                      <td className="px-2 py-2 border text-center uppercase">{item.datecreated? new Date(item.datecreated)
                            .toLocaleString('en-MY', {
                              day: '2-digit',
                              month: '2-digit',
                              year: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: true
                            })
                            .replace(',', '')
                        : '-'}</td>
                      <td className="px-2 py-2 border text-center uppercase">{item.status}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="p-4 text-center text-gray-500">
                    No items found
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

export default ItemListing;
