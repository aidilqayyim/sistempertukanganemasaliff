import React from "react";
import { UserAuth } from "../context/AuthContext";
import { useState, useEffect } from "react";
import { supabase } from "../supabaseClient";

const App = () => {
  const [transactionData, setTransactionData] = useState([]);
  const [installmentData, setInstallmentData] = useState([]);
  const [bulkOrderData, setBulkOrderData] = useState([]);
  const [goldPurchaseData, setGoldPurchaseData] = useState([]);
  const [error, setError] = useState('');
  const [transactionPrice, setTransactionPrice] = useState('');
  const [installmentPrice, setInstallmentPrice] = useState('');
  const [bulkOrderPrice, setBulkOrderPrice] = useState('');
  const [goldPurchasePrice, setGoldPurchasePrice] = useState('');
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
      try {
        // Fetch transaction gold price
        const { data: transactionData, error: transactionError } = await supabase
          .from('goldprice_transaction')
          .select('*')
          .order('dateupdated', { ascending: false })
          .limit(1);

        // Fetch installment gold price
        const { data: installmentData, error: installmentError } = await supabase
          .from('goldprice_installment')
          .select('*')
          .order('dateupdated', { ascending: false })
          .limit(1);

        // Fetch bulk order gold price
        const { data: bulkOrderData, error: bulkOrderError } = await supabase
          .from('goldprice_bulkorder')
          .select('*')
          .order('dateupdated', { ascending: false })
          .limit(1);

        // Fetch gold purchase price
        const { data: goldPurchaseData, error: goldPurchaseError } = await supabase
          .from('goldprice_goldpurchase')
          .select('*')
          .order('dateupdated', { ascending: false })
          .limit(1);

        if (transactionError || installmentError || bulkOrderError || goldPurchaseError) {
          setError('Error fetching data');
        } else {
          setTransactionData(transactionData);
          setInstallmentData(installmentData);
          setBulkOrderData(bulkOrderData);
          setGoldPurchaseData(goldPurchaseData);
        }
      } catch (error) {
        setError(error.message);
      }
    };

    getData();
  }, []);

  if (error) window.alert(`Error: ${error}`);

  const handleSetPrice = async (e, priceType, price, setPrice, table) => {
    e.preventDefault();
    if (!price) return window.alert("Please enter a gold price.");

    const confirm = window.confirm(`Set RM ${price} as the current ${priceType} gold price?`);
    if (!confirm) return;

    setLoading(true);

    const formattedPrice = parseFloat(price).toFixed(2);

    try {
      const { data, error } = await supabase
        .from(table)
        .insert([
          {
            price: formattedPrice,
            dateupdated: nowFormatted
          }
        ]);

      if (error) {
        window.alert(`Error setting ${priceType} price: ${error.message}`);
      } else {
        setPrice('');
        window.alert(`${priceType} price updated successfully!`);
        window.location.reload();
      }
    } catch (error) {
      console.error(`Error setting ${priceType} price:`, error);
      window.alert(`An error occurred while setting the ${priceType} price.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="">
      {/* Main content */}
      <main className="flex-1">
        {/* Top Header */}
        <header className="bg-white shadow p-4 mb-3 rounded-sm">
          <h1 className="text-2xl font-bold text-yellow-700">Dashboard</h1>
          <p className="text-sm text-gray-500">Welcome to the Jewellery Shop Management System</p>
        </header>
      </main>

      <div className="bg-white shadow-md rounded-md overflow-hidden mb-6">
        {/* Header */}
        <div className="border-b bg-yellow-50 px-4 py-2">
          <h2 className="text-lg font-bold text-yellow-700">Transaction Gold Price</h2>
        </div>

        {/* Latest Price Info */}
        <div className="w-[400px] px-6 py-4 grid grid-cols-2 gap-y-2 text-sm text-gray-700 items-center">
          <div className="font-semibold text-gray-600">Current Price (RM/g)</div>
          <div className="text-right text-lg font-bold">RM {parseFloat(transactionData[0]?.price || 0).toFixed(2)}</div>

          <div className="font-semibold text-gray-600">Last Updated</div>
          <div className="text-right text-xs">
            {transactionData[0]?.dateupdated ? new Date(transactionData[0].dateupdated).toLocaleString('en-GB', {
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
        <div className="border-t bg-gray-50 px-6 py-4">
          <form onSubmit={(e) => handleSetPrice(e, 'transaction', transactionPrice, setTransactionPrice, 'goldprice_transaction')} className="flex items-center space-x-4">
            <label htmlFor="transactionPrice" className="font-semibold text-gray-600 text-sm min-w-[200px]">
              Enter new gold price (RM/g)
            </label>
            <input
              id="transactionPrice"
              type="number"
              min="0"
              step="0.01"
              value={transactionPrice}
              onChange={(e) => setTransactionPrice(e.target.value)}
              className="border border-gray-300 rounded px-2 py-1 w-32 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500 bg-white"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-yellow-700 text-white px-3 py-1 text-sm rounded hover:bg-yellow-900 focus:outline-none focus:ring-2 focus:ring-yellow-500 disabled:opacity-50 duration-200"
            >
              {loading ? 'Submitting...' : 'Submit'}
            </button>
          </form>
        </div>
      </div>

      <div className="bg-white shadow-md rounded-md overflow-hidden mb-6">
        {/* Header */}
        <div className="border-b bg-yellow-50 px-4 py-2">
          <h2 className="text-lg font-bold text-yellow-700">Installment Gold Price</h2>
        </div>

        {/* Latest Price Info */}
        <div className="w-[400px] px-6 py-4 grid grid-cols-2 gap-y-2 text-sm text-gray-700 items-center">
          <div className="font-semibold text-gray-600">Current Price (RM/g)</div>
          <div className="text-right text-lg font-bold">RM {parseFloat(installmentData[0]?.price || 0).toFixed(2)}</div>

          <div className="font-semibold text-gray-600">Last Updated</div>
          <div className="text-right text-xs">
            {installmentData[0]?.dateupdated ? new Date(installmentData[0].dateupdated).toLocaleString('en-GB', {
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
        <div className="border-t bg-gray-50 px-6 py-4">
          <form onSubmit={(e) => handleSetPrice(e, 'installment', installmentPrice, setInstallmentPrice, 'goldprice_installment')} className="flex items-center space-x-4">
            <label htmlFor="installmentPrice" className="font-semibold text-gray-600 text-sm min-w-[200px]">
              Enter new gold price (RM/g)
            </label>
            <input
              id="installmentPrice"
              type="number"
              min="0"
              step="0.01"
              value={installmentPrice}
              onChange={(e) => setInstallmentPrice(e.target.value)}
              className="border border-gray-300 rounded px-2 py-1 w-32 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500 bg-white"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-yellow-700 text-white px-3 py-1 text-sm rounded hover:bg-yellow-900 focus:outline-none focus:ring-2 focus:ring-yellow-500 disabled:opacity-50 duration-200"
            >
              {loading ? 'Submitting...' : 'Submit'}
            </button>
          </form>
        </div>
      </div>

      <div className="bg-white shadow-md rounded-md overflow-hidden mb-6">
        {/* Header */}
        <div className="border-b bg-yellow-50 px-4 py-2">
          <h2 className="text-lg font-bold text-yellow-700">Bulk Order Gold Price</h2>
        </div>

        {/* Latest Price Info */}
        <div className="w-[400px] px-6 py-4 grid grid-cols-2 gap-y-2 text-sm text-gray-700 items-center">
          <div className="font-semibold text-gray-600">Current Price (RM/g)</div>
          <div className="text-right text-lg font-bold">RM {parseFloat(bulkOrderData[0]?.price || 0).toFixed(2)}</div>

          <div className="font-semibold text-gray-600">Last Updated</div>
          <div className="text-right text-xs">
            {bulkOrderData[0]?.dateupdated ? new Date(bulkOrderData[0].dateupdated).toLocaleString('en-GB', {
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
        <div className="border-t bg-gray-50 px-6 py-4">
          <form onSubmit={(e) => handleSetPrice(e, 'bulk order', bulkOrderPrice, setBulkOrderPrice, 'goldprice_bulkorder')} className="flex items-center space-x-4">
            <label htmlFor="bulkOrderPrice" className="font-semibold text-gray-600 text-sm min-w-[200px]">
              Enter new gold price (RM/g)
            </label>
            <input
              id="bulkOrderPrice"
              type="number"
              min="0"
              step="0.01"
              value={bulkOrderPrice}
              onChange={(e) => setBulkOrderPrice(e.target.value)}
              className="border border-gray-300 rounded px-2 py-1 w-32 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500 bg-white"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-yellow-700 text-white px-3 py-1 text-sm rounded hover:bg-yellow-900 focus:outline-none focus:ring-2 focus:ring-yellow-500 disabled:opacity-50 duration-200"
            >
              {loading ? 'Submitting...' : 'Submit'}
            </button>
          </form>
        </div>
      </div>

      <div className="bg-white shadow-md rounded-md overflow-hidden mb-6">
        {/* Header */}
        <div className="border-b bg-yellow-50 px-4 py-2">
          <h2 className="text-lg font-bold text-yellow-700">Gold Purchase Gold Price</h2>
        </div>

        {/* Latest Price Info */}
        <div className="w-[400px] px-6 py-4 grid grid-cols-2 gap-y-2 text-sm text-gray-700 items-center">
          <div className="font-semibold text-gray-600">Current Price (RM/g)</div>
          <div className="text-right text-lg font-bold">RM {parseFloat(goldPurchaseData[0]?.price || 0).toFixed(2)}</div>

          <div className="font-semibold text-gray-600">Last Updated</div>
          <div className="text-right text-xs">
            {goldPurchaseData[0]?.dateupdated ? new Date(goldPurchaseData[0].dateupdated).toLocaleString('en-GB', {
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
        <div className="border-t bg-gray-50 px-6 py-4">
          <form onSubmit={(e) => handleSetPrice(e, 'gold purchase', goldPurchasePrice, setGoldPurchasePrice, 'goldprice_goldpurchase')} className="flex items-center space-x-4">
            <label htmlFor="goldPurchasePrice" className="font-semibold text-gray-600 text-sm min-w-[200px]">
              Enter new gold price (RM/g)
            </label>
            <input
              id="goldPurchasePrice"
              type="number"
              min="0"
              step="0.01"
              value={goldPurchasePrice}
              onChange={(e) => setGoldPurchasePrice(e.target.value)}
              className="border border-gray-300 rounded px-2 py-1 w-32 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500 bg-white"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-yellow-700 text-white px-3 py-1 text-sm rounded hover:bg-yellow-900 focus:outline-none focus:ring-2 focus:ring-yellow-500 disabled:opacity-50 duration-200"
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
