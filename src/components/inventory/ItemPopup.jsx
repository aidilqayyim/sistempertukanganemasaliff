import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';

const ItemPopup = () => {
  const [data, setData] = useState([]);
  const [error, setError] = useState(null);
  const [item, setItem] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data, error } = await supabase.from('inventory').select('*');
        if (error) throw error;
        setData(data || []);
      } catch (err) {
        setError(err.message);
        window.alert(`Error: ${err.message}`);
      }
    };
    fetchData();
  }, []);

  // Auto-search with debounce
  useEffect(() => {
    const delayDebounce = setTimeout(async () => {
      try {
        if (item.trim() === '') {
          const { data, error } = await supabase.from('inventory').select('*');
          if (error) throw error;
          setData(data || []);
        } else {
          const { data, error } = await supabase
            .from('inventory')
            .select('*')
            .ilike('itemid', `%${item}%`);
          if (error) throw error;
          setData(data || []);
        }
        setCurrentPage(1); // Reset to first page after search
      } catch (err) {
        setError(err.message);
        window.alert(`Error: ${err.message}`);
      }
    }, 300); // 300ms debounce

    return () => clearTimeout(delayDebounce);
  }, [item]);

  const handleNextPage = () => {
    if (currentPage < Math.ceil(data.length / itemsPerPage)) {
      setCurrentPage((prev) => prev + 1);
    }
  };

  const handlePreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage((prev) => prev - 1);
    }
  };

  const handleItemClick = (itemid) => {
    if (window.opener) {
      // Send selectedItemCode key to match main window listener
      window.opener.postMessage({ selectedItem: itemid }, '*');
      window.close();
    }
  };

  const totalPages = Math.ceil(data.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentData = data.slice(startIndex, startIndex + itemsPerPage);
  const startEntry = data.length === 0 ? 0 : startIndex + 1;
  const endEntry = Math.min(startIndex + itemsPerPage, data.length);

  return (
    <div>
      <section className="shadow rounded bg-white p-6 flex flex-col">
        <div className="border-b bg-yellow-50 p-4">
          <h2 className="text-lg font-semibold text-gray-700">Recent Item Listing</h2>
        </div>

        <div className="space-x-2 my-4">
          <label htmlFor="searchbox" className="text-sm text-gray-600 font-medium">
            Search (by item code)
          </label>
          <input
            onChange={(e) => setItem(e.target.value.toUpperCase())}
            value={item}
            id="searchbox"
            className="border w-48 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase"
            placeholder=""
          />
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full table-auto border text-xs">
            <thead>
              <tr className="bg-yellow-600 text-white">
                <th className="p-2 border w-[130px]">Item Code</th>
                <th className="p-2 border w-[250px]">Item Name</th>
                <th className="p-2 border w-[140px]">Type</th>
                <th className="p-2 border w-[100px]">Weight (g)</th>
                <th className="p-2 border w-[100px]">Purity</th>
                <th className="p-2 border w-[150px]">Making Charges (RM)</th>
                <th className="p-2 border w-[130px]">Date Created</th>
              </tr>
            </thead>
            <tbody className="text-gray-600 text-xs">
              {currentData.length > 0 ? (
                currentData.map((item, index) => {
                  const formattedWeight = parseFloat(item.weight).toFixed(2);
                  const formattedMakingCharges = parseFloat(item.makingcharges).toFixed(2);
                  return (
                    <tr
                      key={item.itemid}
                      className={`hover:bg-gray-200 duration-200 ${
                        index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'
                      }`}
                    >
                      <td className="p-2 border text-center">
                        <h1
                          onClick={() => handleItemClick(item.itemid)}
                          className="text-blue-500 hover:text-blue-700 underline cursor-pointer"
                        >
                          {item.itemid}
                        </h1>
                      </td>
                      <td className="px-2 py-2 border text-center">{item.name}</td>
                      <td className="px-2 py-2 border text-center">{item.type}</td>
                      <td className="px-2 py-2 border text-center">{formattedWeight}</td>
                      <td className="px-2 py-2 border text-center">{item.purity}</td>
                      <td className="px-2 py-2 border text-center">{formattedMakingCharges}</td>
                      <td className="px-2 py-2 border text-center">{item.datecreated}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="p-4 text-center text-gray-500 text-xs">
                    No items found
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Pagination Controls */}
          <div className="mt-2 flex justify-between items-center space-x-1 text-[13px] font-normal text-gray-600">
            <h1>
              Showing {startEntry} to {endEntry} of {data.length} entries
            </h1>

            {currentPage > 1 ? (
              <button
                onClick={handlePreviousPage}
                className="bg-gray-700 text-white px-3 py-1 rounded hover:bg-gray-800 transition duration-200 text-sm"
              >
                Back
              </button>
            ) : (
              <div />
            )}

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

export default ItemPopup;
