import React from "react";
import { UserAuth } from "../context/AuthContext";
import { useState, useEffect } from "react";
import { supabase } from "../supabaseClient";

const App = () => {
  const [data, setData] = useState([]);
  const [error, setError] = useState('');
  const [price, setPrice] = useState('');
  const [loading, setLoading] = useState(false);
  const { setNewPrice } = UserAuth();

  const nowFormatted = new Date().toLocaleString('en-MY', {
    timeZone: 'Asia/Kuala_Lumpur',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  useEffect(() => {
    const getData = async () => {
      const { data, error } = await supabase
        .from('goldprice')
        .select('*')
        .order('dateupdated', { ascending: false })
        .limit(1);

      if (error) setError(error.message);
      else setData(data);
    };

    getData();
  }, []);

  if (error) window.alert(`Error: ${error}`);

  const handleSetPrice = async (e) => {
    e.preventDefault();
    if (!price) return window.alert("Please enter a gold price.");

    const confirm = window.confirm(`Set RM ${price} as the current gold price?`);
    if (!confirm) return;

    setLoading(true);

    const formattedPrice = parseFloat(price).toFixed(2);

    try {
      const result = await setNewPrice(formattedPrice, nowFormatted);

      if (result.success) {
        setPrice('');
        window.alert(result.message);
        window.location.reload();
      } else {
        window.alert(result.message);
      }
    } catch (error) {
      console.error("Error setting price:", error);
      window.alert("An error occurred while setting the price.");
    } finally {
      setLoading(false);
    }
  };

  const latestPrice = data[0]?.price;
  const lastUpdated = data[0]?.dateupdated;

  return (
    <div className="">
      {/* Main content */}
      <main className="flex-1">
        {/* Top Header */}
        <header className="bg-white shadow p-4 mb-5 rounded-sm">
          <h1 className="text-2xl font-bold text-yellow-700">Dashboard</h1>
          <p className="text-sm text-gray-500">Welcome to the Jewellery Shop Management System</p>
        </header>
      </main>

      <div className="bg-white shadow-md rounded-md overflow-hidden mb-8">
        {/* Header */}
        <div className="border-b bg-yellow-50 px-5 py-3">
          <h2 className="text-xl font-bold text-yellow-700">Gold Price</h2>
        </div>

        {/* Latest Price Info */}
        <div className=" w-[500px] px-10 py-6 grid grid-cols-2 gap-y-3 text-sm text-gray-700 items-center">
          <div className="font-semibold text-gray-600">Current Price (RM/g)</div>
          <div className="text-right text-xl font-bold">RM {parseFloat(latestPrice || 0).toFixed(2)}</div>

          <div className="font-semibold text-gray-600">Last Updated</div>
          <div className="text-right text-sm">
            {lastUpdated ? new Date(lastUpdated).toLocaleString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
            }) : '--'}
          </div>
        </div>

        {/* Set New Price */}
        <div className="border-t bg-gray-50 px-10 py-6">
          <form onSubmit={handleSetPrice} className="flex items-center space-x-8">
            <label htmlFor="price" className="font-semibold text-gray-600 min-w-[260px]">
              Enter new gold price (RM/g)
            </label>
            <input
              id="price"
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="border border-gray-300 rounded px-3 py-2 w-40 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500 bg-white"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-yellow-700 text-white px-4 py-2 rounded hover:bg-yellow-900 focus:outline-none focus:ring-2 focus:ring-yellow-500 disabled:opacity-50 duration-200"
            >
              {loading ? 'Submitting...' : 'Submit'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default App;
