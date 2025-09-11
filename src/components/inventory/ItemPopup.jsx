import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';

const ItemPopup = () => {
  const [data, setData] = useState([]);
  const [item, setItem] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [showAllItems, setShowAllItems] = useState(false);
  const itemsPerPage = 10;

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Only fetch initial data when component mounts
    const fetchInitialData = async () => {
      try {
        setLoading(true);
        let query = supabase.from('inventory').select('*');
        
        // Filter to show only available items if checkbox is not checked
        if (!showAllItems) {
          query = query.eq('status', 'available');
        }
        
        const { data, error } = await query;
        if (error) throw error;
        setData(data || []);
      } catch (err) {
        console.error('Error fetching initial data:', err);
      } finally {
        setLoading(false);
      }
    };
    
    fetchInitialData();
    // This effect should only run once on component mount and when showAllItems changes
  }, [showAllItems]);

  // Auto-search with debounce
  useEffect(() => {
    if (item.trim() === '') {
      // If item is empty, don't perform search
      return;
    }
    
    const delayDebounce = setTimeout(async () => {
      try {
        setLoading(true);
        let query = supabase.from('inventory').select('*');
        
        if (item.trim() !== '') {
          query = query.ilike('itemid', `%${item}%`);
        }
        
        // Filter to show only available items if checkbox is not checked
        if (!showAllItems) {
          query = query.eq('status', 'available');
        }
        
        const { data, error } = await query;
        if (error) throw error;
        setData(data || []);
        setCurrentPage(1); // Reset to first page after search
      } catch (err) {
        console.error('Search error:', err);
        // Avoid repeated alerts for failed searches
        if (err.message !== 'Network error') {
          window.alert(`Error: ${err.message}`);
        }
      } finally {
        setLoading(false);
      }
    }, 500); // Increased debounce to 500ms for better performance

    return () => clearTimeout(delayDebounce);
  }, [item, showAllItems]);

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

  const handleItemClick = (itemid, itemStatus) => {
    // Check if the item is sold and show confirmation
    if (itemStatus?.toLowerCase() === 'sold') {
      const confirmed = window.confirm(
        'This item is already SOLD. Are you sure you want to select it?'
      );
      if (!confirmed) {
        return; // Don't proceed if user cancels
      }
    } else if (itemStatus?.toLowerCase() === 'reserved') {
      const confirmed = window.confirm(
        'This item is already RESERVED. Are you sure you want to select it?'
      );
      if (!confirmed) {
        return; // Don't proceed if user cancels
      }

    }
    
    if (window.opener) {
      // Send selectedItemCode key to match main window listener
      window.opener.postMessage({ selectedItem: itemid }, '*');
      window.close();
    }
  };

  const handleShowAllItemsChange = (e) => {
    setShowAllItems(e.target.checked);
    setCurrentPage(1); // Reset to first page when filter changes
  };

  const totalPages = Math.ceil(data.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentData = data.slice(startIndex, startIndex + itemsPerPage);
  const startEntry = data.length === 0 ? 0 : startIndex + 1;
  const endEntry = Math.min(startIndex + itemsPerPage, data.length);

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'available':
        return 'text-green-600 font-semibold';
      case 'sold':
        return 'text-red-600 font-semibold';
      case 'reserved':
        return 'text-gray-500 font-semibold';
      default:
        return 'text-gray-700';
    }
  };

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

        {/* Checkbox to show all items */}
        <div className="mb-4">
          <label className="flex items-center space-x-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={showAllItems}
              onChange={handleShowAllItemsChange}
              className="rounded border-gray-300 text-yellow-600 focus:ring-yellow-500"
            />
            <span>Show all items</span>
          </label>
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
                <th className="p-2 border w-[120px]">Status</th>
                <th className="p-2 border w-[130px]">Date Created</th>
              </tr>
            </thead>
            <tbody className="text-gray-600 text-xs">
              {loading ? (
                <tr>
                  <td colSpan="8" className="p-4 text-center text-gray-500 text-xs">
                    Loading...
                  </td>
                </tr>
              ) : currentData.length > 0 ? (
                currentData.map((item, index) => {
                  const formattedMakingCharges = parseFloat(item.makingcharges).toFixed(2);
                  return (
                    <tr
                      key={item.itemid}
                      className={`hover:bg-gray-200 duration-200 uppercase ${
                        index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'
                      }`}
                    >
                      <td className="p-2 border text-center">
                        <h1
                          onClick={() => handleItemClick(item.itemid, item.status)}
                          className="text-blue-500 hover:text-blue-700 underline cursor-pointer"
                        >
                          {item.itemid}
                        </h1>
                      </td>
                      <td className="px-2 py-2 border text-center">{item.name}</td>
                      <td className="px-2 py-2 border text-center">{item.type}</td>
                      <td className="px-2 py-2 border text-center">{item.weight}</td>
                      <td className="px-2 py-2 border text-center">{item.purity}</td>
                      <td className="px-2 py-2 border text-center">{formattedMakingCharges}</td>
                      <td className="px-2 py-2 border text-center">
                        <span className={getStatusColor(item.status)}>
                          {item.status?.toUpperCase() || 'N/A'}
                        </span>
                      </td>
                      <td className="px-2 py-2 border text-center">
                        {item.datecreated ? new Date(item.datecreated).toLocaleString('en-MY', {
                          day: '2-digit',
                          month: '2-digit', 
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                          hour12: true
                        }).replace(',', '') : 'N/A'}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="p-4 text-center text-gray-500 text-xs">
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