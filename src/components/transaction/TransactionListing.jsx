import React, { useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import { Link } from 'react-router-dom';

const TransactionHistory = () => {
  const [data, setData] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [refNo, setRefNo] = useState('');
  const [paymenttype, setPaymenType] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const { data, error } = await supabase
      .from('transaction')
      .select('refno, customername, itemid, paymenttype, inventory(name)')
      .order('refno', { ascending: false });

    if (error) {
      alert(error.message);
    } else {
      setData(data || []);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();

    let query = supabase.from('transaction').select('*, inventory(*)');

    if (customerName) query = query.ilike('customername', `%${customerName}%`);
    if (refNo) query = query.ilike('refno', `%${refNo}%`);
    if (paymenttype) query = query.ilike('paymenttype', `%${paymenttype}%`);

    const { data: filteredData, error } = await query.order('bookno', { ascending: false });

    if (error) {
      alert(error.message);
    } else {
      setData(filteredData || []);
    }
  };

  const handleReset = () => {
    setCustomerName('');
    setRefNo('');
    setPaymenType('');
    fetchData();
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
          <div className="py-5 px-10 grid grid-cols-2 gap-x-10 gap-y-3 text-sm">
            <div className="flex items-center space-x-4">
              <label className="w-32 font-semibold text-gray-600">Customer Name</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="border w-80 px-3 py-2 rounded bg-gray-50 uppercase text-sm"
              />
            </div>
            <div className="flex items-center space-x-4">
              <label className="w-32 font-semibold text-gray-600">Ref No</label>
              <input
                type="text"
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                className="border w-80 px-3 py-2 rounded bg-gray-50 uppercase text-sm"
              />
            </div>
            <div className="flex items-center space-x-4">
              <label className="w-32 font-semibold text-gray-600">Payment Type</label>
              <select
                value={paymenttype}
                onChange={(e) => setPaymenType(e.target.value)}
                className="border w-80 px-3 py-2 rounded bg-gray-50 text-sm"
              >
                <option value="">[Please select]</option>
                <option value="CASH">CASH</option>
                <option value="CARD">CARD</option>
                <option value="QR TRANSFER">QR TRANSFER</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end space-x-2 pr-6 pb-6">
            <button
              type="submit"
              className="bg-gray-700 text-white px-4 py-2 rounded hover:bg-gray-800"
            >
              Search
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="bg-gray-700 text-white px-4 py-2 rounded hover:bg-gray-800"
            >
              Reset
            </button>
          </div>
        </form>
      </section>

      {/* Results Table */}
      <section className="shadow rounded bg-white p-6">
        <h2 className="text-lg font-semibold text-gray-700 mb-4">Transaction History</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full border table-fixed">
            <thead>
              <tr className="bg-yellow-600 text-white text-sm">
                <th className="p-2 border w-[60px] font-semibold">Ref No</th>
                <th className="p-2 border w-[150px] font-semibold">Customer Name</th>
                <th className="p-2 border w-[100px] font-semibold">Item No</th>
                <th className="p-2 border w-[150px] font-semibold">Item Name</th>
                <th className="p-2 border w-[120px] font-semibold">Payment Type</th>
                <th className="p-2 border w-[100px] font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="text-gray-600 text-sm">
              {currentData.length > 0 ? (
                currentData.map((item, index) => (
                  <tr
                    key={item.refno}
                    className={index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'}
                  >
                    <td className="p-2 border text-center">
                      <Link
                        to={`/transaction/transactionDetails?RefNo=${item.refno}`}
                        className="text-blue-500 underline hover:text-blue-700"
                      >
                        {item.refno || '-'}
                      </Link>
                    </td>
                    <td className="p-2 border text-center">{item.customername}</td>
                    <td className="p-2 border text-center">{item.itemid || '—'}</td>
                    <td className="p-2 border text-center">{item.inventory?.name || 'N/A'}</td>
                    <td className="p-2 border text-center">{item.paymenttype || '-'}</td>
                    <td className="p-2 border text-center">
                      <Link
                        to={`/booking/bookingDetails?bookingNo=${item.bookno}`}
                        className="text-blue-500 underline hover:text-blue-700"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="text-center p-4 text-gray-500">
                    No transactions found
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

export default TransactionHistory;
