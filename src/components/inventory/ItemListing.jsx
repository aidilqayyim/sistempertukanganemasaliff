import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { Link } from 'react-router-dom';

const ItemListing = () => {
  const [data, setData] = useState([]);
  const [error, setError] = useState(null);
  
  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data, error } = await supabase
        .from('inventory')
        .select('*')
        .order('status', { ascending: true }) // 'available' comes before other values alphabetically
        .order('datecreated', { ascending: false });

        
        if (error) throw error;
        setData(data || []);
      } catch (err) {
        setError(err.message);
        window.alert(`Error: ${err.message}`);
      }
    };
  
    fetchData();
  }, []);

  const handleSearch = () => {
    // Implement search functionality
  };

  const handleReset = () => {
    // Implement reset functionality
  };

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

      {/* Recent Result Table */}
      <section className="shadow rounded bg-white p-6">
        <h2 className="text-lg font-semibold text-gray-700 mb-4">Recent Item Listing</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full table-auto border">
            <thead>
              <tr className="bg-yellow-600 text-white text-sm">
                <th className="p-2 border w-[130px]  font-semibold">Item Code</th>
                <th className="p-2 border w-[250px]  font-semibold">Item Name</th>
                <th className="p-2 border w-[100px]  font-semibold">Type</th>
                <th className="p-2 border w-[100px]  font-semibold">Weight (g)</th>
                <th className="p-2 border w-[80px]  font-semibold">Purity</th>
                <th className="p-2 border w-[180px]  font-semibold">Making Charges (RM)</th>
                <th className="p-2 border w-[130px]  font-semibold">Date Created</th>
                <th className="p-2 border w-[130px]  font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="text-gray-600">
              {data.length > 0 ? (
                data.map((item, index) => {
                  const formattedWeight = parseFloat(item.weight).toFixed(2);
                  const formattedMakingCharges = parseFloat(item.makingcharges).toFixed(2);
                  return (
                    <tr 
                      key={item.itemid} 
                      className={`text-sm hover:bg-gray-200 duration-200 ${index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'}`}
                    >
                      <td className="p-2 border text-center">
                        <Link to={`/inventory/itemDetails?ItemID=${item.itemid}`} className="text-blue-500 hover:text-blue-700 underline uppercase">
                          {item.itemid}
                        </Link>
                      </td>
                      <td className="px-2 py-2 border text-center uppercase">{item.name}</td>
                      <td className="px-2 py-2 border text-center uppercase">{item.type}</td>
                      <td className="px-2 py-2 border text-center uppercase">{formattedWeight}</td>
                      <td className="px-2 py-2 border text-center uppercase">{item.purity}</td>
                      <td className="px-2 py-2 border text-center uppercase">{formattedMakingCharges}</td>
                      <td className="px-2 py-2 border text-center uppercase">{item.datecreated}</td>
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
      </section>
    </div>
  );
};

export default ItemListing;