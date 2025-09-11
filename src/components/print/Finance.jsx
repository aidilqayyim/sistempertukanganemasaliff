import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { ChevronDown } from 'lucide-react';

const Finance = () => {
  const getTodayMidnightLocal = () => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const pad = (num) => String(num).padStart(2, '0');
    const yyyy = now.getFullYear();
    const mm = pad(now.getMonth() + 1);
    const dd = pad(now.getDate());
    const hh = pad(now.getHours());
    const min = pad(now.getMinutes());
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
  };

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const [customername, setCustomername] = useState('');
  const [datefrom, setDatefrom] = useState(getTodayMidnightLocal());
  const [dateto, setDateto] = useState('');
  const [type, setType] = useState('all');
  const [paymenttype, setPaymenttype] = useState('');
  const [createdby, setCreatedby] = useState('');

  const [employees, setEmployees] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const calculateAmountAndCredit = (item) => {
    // If this is a purchase row (has purchaseno) apply purchase-specific rules
    if (item && item.purchaseno) {
      const paidCashQr = (parseFloat(item.cashamount || 0) || 0) + (parseFloat(item.qramount || 0) || 0);
      const total = parseFloat(item.total || 0) || 0;
      const amount = parseFloat((total - paidCashQr).toFixed(2));
      // Put sum(cash+qr) into credit with inverted sign per requirements
      const credit = parseFloat((-paidCashQr).toFixed(2));
      return { amount, credit };
    }

    // If this is a booking row (has bookno) apply booking-specific rules
    if (item && (item.bookno || item._source === 'booking')) {
      const amount = (parseFloat(item.cashamount || 0) || 0) + (parseFloat(item.qramount || 0) || 0) + (parseFloat(item.cardamount || 0) || 0);
      return { amount: parseFloat(amount.toFixed(2)), credit: 0.00 };
    }

    // If this is an installment row (including individual installment payments),
    // amount = cash + qr, credit = 0.00
    if (item && (item.installmentno || item._source === 'installment' || item._source === 'installment_payment')) {
      const amount = (parseFloat(item.cashamount || 0) || 0) + (parseFloat(item.qramount || 0) || 0);
      return { amount: parseFloat(amount.toFixed(2)), credit: 0.00 };
    }

    // Transactions and other non-purchase rows: amount = cash + qr + card, credit = 0.00
    const amount = (parseFloat(item.cashamount || 0) || 0) + (parseFloat(item.qramount || 0) || 0) + (parseFloat(item.cardamount || 0) || 0);
    return { amount: parseFloat(amount.toFixed(2)), credit: 0.00 };
  };

  const getPaymentTypes = (item) => {
    const paymentTypes = [];
    const paymentMethods = [];
    
    // Always add the original payment type if it exists
    if (item.paymenttype) {
      paymentTypes.push(item.paymenttype.toUpperCase());
    }
    
    // Add actual payment methods used (only if they're different from the original paymenttype)
    if (parseFloat(item.cashamount || 0) > 0) {
      if (item.paymenttype?.toLowerCase() !== 'cash') {
        paymentMethods.push('CASH');
      }
    }
    if (parseFloat(item.qramount || 0) > 0) {
      if (!['qr', 'qr transfer'].includes(item.paymenttype?.toLowerCase())) {
        paymentMethods.push('QR TRANSFER');
      }
    }
    if (parseFloat(item.cardamount || 0) > 0) {
      if (item.paymenttype?.toLowerCase() !== 'card') {
        paymentMethods.push('CARD');
      }
    }
    
    // Combine payment type and additional methods
    const allPaymentInfo = [...paymentTypes, ...paymentMethods];
    
    return allPaymentInfo.length > 0 ? allPaymentInfo.join(', ') : '-';
  };

  const formatCredit = (credit) => {
    if (credit === 0) return '0.00';
    return credit > 0 ? `+${credit.toFixed(2)}` : credit.toFixed(2);
  };

  const formatDateTimeMY = (input) => {
    if (!input) return '-';
    const date = new Date(input);
    if (isNaN(date)) return '-';
    return date.toLocaleString('en-MY', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).replace(',', '');
  };

  useEffect(() => {
    const fetchEmployeeData = async () => {
      const { data, error } = await supabase.from('employee').select('username');
      if (error) {
        window.alert('Error fetching employee data:', error.message);
      } else {
        setEmployees(data);
      }
    };

    fetchEmployeeData();
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    setData([]);
    setHasSearched(false);
    setLoading(true);

    try {
      const filters = (query, table) => {
        if (customername.trim() !== '') {
          query = query.ilike('customername', `%${customername}%`);
        }
        if (datefrom && dateto) {
          query = query.gte('date', datefrom).lte('date', dateto);
        } else {
          if (datefrom !== '') {
            query = query.gte('date', datefrom);
          }
          if (dateto !== '') {
            query = query.lte('date', dateto);
          }
        }
        if (paymenttype && paymenttype !== '' && paymenttype !== 'all') {
          query = query.eq('paymenttype', paymenttype);
        }
        // Apply fixed status filters per table:
        // - transaction & purchase: only 'closed'
        // - installments: 'closed', 'pending', 'reopened'
        // - booking: 'completed', 'closed'
        if (table === 'installments') {
          query = query.in('status', ['closed', 'pending', 'reopened']);
        } else if (table === 'transaction' || table === 'purchase') {
          query = query.eq('status', 'closed');
        } else if (table === 'booking') {
          query = query.in('status', ['closed']);
        }
        if (createdby.trim() !== '') {
          query = query.eq('employeecreated', createdby);
        }
        return query;
      };

      const fetchTable = async (table) => {
        let query = supabase.from(table).select(`*, inventory:itemid ( name )`);
        query = filters(query, table);
        const { data, error } = await query
          .order('date', { ascending: false })         // primary sort
          .order('paymenttime', { ascending: false }); // secondary sort
        if (error) throw error;
        return data || [];
      };

      const fetchInstallments = async () => {
        // Fetch installments applying the same filters and include inventory name
        let query = supabase.from('installments').select(`*, inventory:itemid ( name )`);
        query = filters(query);
        const { data: instData, error: instError } = await query.order('date', { ascending: false });
        if (instError) throw instError;

        if (!instData || instData.length === 0) return [];

        // Collect installmentnos and fetch all related payments in one call
        const installmentNos = instData.map(i => i.installmentno);
        // Fetch payments ordered by paymenttime descending
        const { data: allPayments } = await supabase
          .from('installments_payment')
          .select('*')
          .in('installmentno', installmentNos)
          .order('paymenttime', { ascending: false });

        // Group payments by installmentno for easy lookup
        const paymentsByInstallment = (allPayments || []).reduce((acc, p) => {
          const key = p.installmentno;
          if (!acc[key]) acc[key] = [];
          acc[key].push(p);
          return acc;
        }, {});

        const results = [];

        for (const inst of instData) {
          const payments = paymentsByInstallment[inst.installmentno] || [];

          if (payments.length > 0) {
            // create one report row per payment
            for (const p of payments) {
              results.push({
                ...inst,
                // use payment amounts from this payment row
                cashamount: parseFloat(p.cashamount || 0) || 0,
                qramount: parseFloat(p.qramount || 0) || 0,
                cardamount: parseFloat(p.cardamount || 0) || 0,
                paymenttime: p.paymenttime || inst.paymenttime || null,
                refno: inst.installmentno,
                _source: 'installment_payment',
              });
            }
          } else {
            // no payments: include single row with zeros
            results.push({
              ...inst,
              cashamount: 0,
              qramount: 0,
              cardamount: 0,
              paymenttime: inst.paymenttime || null,
              refno: inst.installmentno,
              _source: 'installment',
            });
          }
        }

        return results;
      };

      let results = [];
      if (type === 'all') {
        const [transactionData, purchaseData, installmentsData, bookingData] = await Promise.all([
          fetchTable('transaction'),
          fetchTable('purchase'),
          fetchInstallments(),
          fetchTable('booking'),
        ]);
        results = [
          ...transactionData.map((item) => ({ ...item, _source: 'transaction' })),
          ...purchaseData.map((item) => ({ ...item, _source: 'purchase' })),
          ...installmentsData.map((item) => ({ ...item, _source: 'installment' })),
          ...bookingData.map((item) => ({ ...item, _source: 'booking' })),
        ];
      } else if (type === 'transactions') {
        results = await fetchTable('transaction');
      } else if (type === 'goldpurchase') {
        results = await fetchTable('purchase');
      } else if (type === 'installments') {
        results = await fetchInstallments();
      } else if (type === 'booking') {
        results = await fetchTable('booking');
      } else {
        // unknown type, return empty
        results = [];
      }

      // Sort results by paymenttime only (descending)
      results.sort((a, b) => {
        const timeA = new Date(a.paymenttime || 0).getTime();
        const timeB = new Date(b.paymenttime || 0).getTime();
        return timeB - timeA;
      });
      
      setData(results);
      setHasSearched(true);
      setCurrentPage(1);
      setLoading(false);
    } catch (err) {
      console.error('Search error:', err);
      window.alert(`Error: ${err.message}`);
    }
  };

  const handleReset = () => {
    setCustomername('');
    setDatefrom('');
    setDateto('');
    setType('all');
    setPaymenttype('');
    setCreatedby('');
    setData([]);
    setHasSearched(false);
  };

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

  const totalPages = Math.ceil(data.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentData = data.slice(startIndex, startIndex + itemsPerPage);
  const startEntry = data.length === 0 ? 0 : startIndex + 1;
  const endEntry = Math.min(startIndex + itemsPerPage, data.length);

  const handlePrint = () => {
    const params = new URLSearchParams({
      customername,
      datefrom,
      dateto,
      type,
      paymenttype,
      createdby,
    });
    window.open(`/finance/print?${params.toString()}`, '_blank','noopener','noreferrer');
  };

  return (
    <div>
      <section className="bg-white shadow rounded mb-6">
        <div className="border-b bg-yellow-50 p-4">
          <h2 className="text-xl font-bold text-yellow-700">Search Criteria</h2>
        </div>
        <form onSubmit={handleSearch}>
          <div className="py-5 px-10 grid grid-cols-2 gap-x-10 gap-y-2 text-[13.5px]">
            {/* Customer Name */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Customer Name</label>
              <input
                className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none uppercase bg-gray-50"
                type="text"
                value={customername}
                onChange={(e) => setCustomername(e.target.value)}
              />
            </div>

            {/* Date From */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Date From</label>
              <input
                value={datefrom}
                onChange={(e) => setDatefrom(e.target.value)}
                className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                type="datetime-local"
              />
            </div>

            {/* Type */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Type</label>
              <div className="flex w-auto items-center">
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="appearance-none border w-80 h-auto border-gray-300 rounded px-3 py-2 pr-8 focus:outline-none text-xs bg-gray-50"
                >
                  <option value="all">ALL</option>
                  <option value="transactions">Transactions</option>
                  <option value="goldpurchase">Gold Purchase</option>
                  <option value="installments">Installments</option>
                  <option value="booking">Booking</option>
                </select>
                <ChevronDown size={18} className="pointer-events-none -ml-7 bg-transparent" />
              </div>
            </div>

            {/* Date To */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Date To</label>
              <input
                value={dateto}
                onChange={(e) => setDateto(e.target.value)}
                className="border w-80 h-auto border-gray-300 rounded px-3 py-2 focus:outline-none text-xs uppercase bg-gray-50"
                type="datetime-local"
              />
            </div>

            {/* Payment Type */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Payment Type</label>
              <div className="flex w-auto items-center">
                <select
                  value={paymenttype}
                  onChange={(e) => setPaymenttype(e.target.value)}
                  className="appearance-none border w-80 h-auto border-gray-300 rounded px-3 py-2 pr-8 focus:outline-none text-xs bg-gray-50"
                >
                  <option value="">[PLEASE SELECT]</option>
                  <option value="all">ALL</option>
                  <option value="qr transfer">QR TRANSFER</option>
                  <option value="cash">CASH</option>
                  <option value="card">CARD</option>
                </select>
                <ChevronDown size={18} className="pointer-events-none -ml-7 bg-transparent" />
              </div>
            </div>

            {/* Created By */}
            <div className="flex flex-row space-x-10 items-center">
              <label className="w-32 font-semibold text-gray-600 mb-1">Created By</label>
              <div className="flex w-auto items-center">
                <select
                  value={createdby}
                  onChange={(e) => setCreatedby(e.target.value)}
                  className="appearance-none border w-80 h-auto border-gray-300 rounded px-3 py-2 pr-8 focus:outline-none text-xs bg-gray-50 uppercase"
                >
                  <option value="">[PLEASE SELECT]</option>
                  {employees.map((item) => (
                    <option key={item.username} value={item.username}>
                      {item.username}
                    </option>
                  ))}
                </select>
                <ChevronDown size={18} className="pointer-events-none -ml-7 bg-transparent" />
              </div>
            </div>
          </div>

          <div className="flex space-x-2 justify-end pr-10 pb-6">
            <button type="submit" className="bg-gray-700 text-white px-4 py-2 rounded hover:bg-gray-800 transition duration-200 text-sm">Search</button>
            <button type="button" onClick={handleReset} className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600 transition duration-200 text-sm">Reset</button>
          </div>
        </form>
      </section>
      {loading ? (
        <div className="text-gray-500">Checking related records...</div>
      ) : (
        <>
          {hasSearched && (
            <section className="shadow rounded bg-white p-6">
              <div className='flex justify-between items-center mb-4'>
                <h2 className="text-lg font-semibold text-gray-700">Payment Collection List</h2>
                <button onClick={handlePrint} className='bg-gray-700 text-white px-5 py-2 rounded hover:bg-gray-800 transition duration-200 text-sm'>
                  Print
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full table-fixed border">
                  <thead>
                    <tr className="bg-yellow-600 text-white text-sm">
                      <th className="p-1 border w-[40px] text-center font-semibold">No.</th>
                      <th className="p-2 border w-[96px] text-center font-semibold">ID</th>
                      <th className="p-2 border w-[128px] text-center font-semibold">Customer Name</th>
                      <th className="p-2 border w-[112px] text-center font-semibold">Item</th>
                      <th className="p-2 border w-[128px] text-center font-semibold">Payment Type</th>
                      <th className="p-2 border w-[96px] text-center font-semibold">Date Created</th>
                      <th className="p-2 border w-[80px] text-center font-semibold">Date & Time Pay</th>
                      <th className="p-2 border w-[80px] text-center font-semibold">Amount</th>
                      <th className="p-2 border w-[80px] text-center font-semibold">Credit</th>
                      <th className="p-2 border w-[80px] text-center font-semibold">Created By</th>
                      <th className="p-2 border w-[80px] text-center font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="text-gray-600">
                    {currentData.length > 0 ? (
                      currentData.map((item, index) => {
                        const { amount, credit } = calculateAmountAndCredit(item);
                        return (
                          <tr
                            key={item.refno || index}
                            className={`uppercase text-sm hover:bg-gray-200 duration-200 ${index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'}`}
                          >
                            <td className="px-1 py-2 border text-center align-top">{startIndex + index + 1}</td>
                            <td className="px-1 py-2 border text-center align-top break-words">{item.refno || item.purchaseno || item.bookno || ''}</td>
                            <td className="px-1 py-2 border text-center align-top break-words">{item.customername}</td>
                            <td className="px-1 py-2 border text-center align-top break-words">{item.inventory?.name || ''}</td>
                            <td className="px-1 py-2 border text-center align-top break-words">{getPaymentTypes(item)}</td>
                            <td className="px-1 py-2 border text-center align-top break-words">{formatDateTimeMY(item.date)}</td>
                            <td className="px-1 py-2 border text-center align-top break-words">{formatDateTimeMY(item.paymenttime)}</td>
                            <td className="px-1 py-2 border text-center align-top break-words">{amount.toFixed(2)}</td>
                            <td className="px-1 py-2 border text-center align-top break-words">{formatCredit(credit)}</td>
                            <td className="px-1 py-2 border text-center align-top break-words">{item.employeecreated || '-'}</td>
                            <td className="px-1 py-2 border text-center align-top break-words">{item.status || '-'}</td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan="11" className="p-4 text-center text-gray-500">
                          No data found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-2 flex justify-between items-center space-x-1 text-[13px] font-normal text-gray-600">
                <h1>
                  Showing {startEntry} to {endEntry} of {data.length} entries
                </h1>
                <div className="space-x-1">
                  {currentPage > 1 && (
                    <button
                      onClick={handlePreviousPage}
                      className="bg-gray-700 text-white px-3 py-1 rounded hover:bg-gray-800 transition duration-200 text-sm"
                    >
                      Back
                    </button>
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
          )}
        </>
      )}
    </div>
  );
};

export default Finance;
