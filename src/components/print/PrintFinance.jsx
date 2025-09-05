import React, { useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import { useLocation } from 'react-router-dom';
import '../print/finance.css';

const PrintFinance = () => {
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);

  const customername = queryParams.get('customername') || '';
  const datefrom = queryParams.get('datefrom') || '';
  const dateto = queryParams.get('dateto') || '';
  const type = queryParams.get('type') || 'all';
  const paymenttype = queryParams.get('paymenttype') || '';
  const statusRaw = queryParams.get('status') || '';
  const status = React.useMemo(() => (statusRaw ? statusRaw.split(',') : []), [statusRaw]);
  const createdby = queryParams.get('createdby') || '';

  const [data, setData] = useState([]);
  const [error, setError] = useState(null);

  const formatStatus = (statuses) => {
    if (!statuses || statuses.length === 0) return '-';
    return statuses.map((s) => s.toUpperCase()).join(', ');
  };


  const getCurrentDate = () => {
    const today = new Date();
    return `${today.getDate().toString().padStart(2, '0')}/${(today.getMonth() + 1)
      .toString()
      .padStart(2, '0')}/${today.getFullYear()}`;
  };

  const getCurrentTime = () => {
    const now = new Date();
    return now.toLocaleTimeString('en-MY', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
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
    const fetchData = async () => {
      try {
        setError(null);
        setData([]);

        const filters = (query) => {
          if (customername.trim() !== '') query = query.ilike('customername', `%${customername}%`);
          if (datefrom && dateto) query = query.gte('date', datefrom).lte('date', dateto);
          else {
            if (datefrom) query = query.gte('date', datefrom);
            if (dateto) query = query.lte('date', dateto);
          }
          if (paymenttype && paymenttype !== 'all') query = query.eq('paymenttype', paymenttype);
          if (status.length > 0) query = query.in('status', status); // ✅ use .in() for array
          if (createdby.trim() !== '') query = query.eq('employeecreated', createdby);
          return query;
        };

        const fetchTable = async (table) => {
          let query = supabase.from(table).select(`*, inventory:itemid ( name )`);
          query = filters(query);
          const { data, error } = await query
            .order('date', { ascending: false })         // primary sort by date
            .order('paymenttime', { ascending: false }); // secondary sort by time
          if (error) throw error;
          return data || [];
        };

        let results = [];
        if (type === 'all') {
          const [transactionData, purchaseData] = await Promise.all([
            fetchTable('transaction'),
            fetchTable('purchase'),
          ]);
          results = [
            ...transactionData.map((item) => ({ ...item, _source: 'transaction' })),
            ...purchaseData.map((item) => ({ ...item, _source: 'purchase' })),
          ];
        } else {
          const table = type === 'transactions' ? 'transaction' : 'purchase';
          results = await fetchTable(table);
        }

        setData(results);
      } catch (err) {
        setError(err.message);
        console.error('Error fetching data:', err);
      }
    };

    fetchData();
  }, [customername, datefrom, dateto, type, paymenttype, statusRaw, status, createdby]);

  const grandTotal = data.reduce((sum, item) => sum + parseFloat(item.total || 0), 0).toFixed(2);

  useEffect(() => {
    if (data.length === 0) return;

    const printTimeout = setTimeout(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    }, 500);

    const afterPrint = () => {
      window.close();
    };

    window.addEventListener('afterprint', afterPrint);

    return () => {
      clearTimeout(printTimeout);
      window.removeEventListener('afterprint', afterPrint);
    };
  }, [data]);

  return (
    <div className="print-finance print-container font-sans p-6">
      {/* Header */}
      <div className="text-center mt-4 mb-8">
        <h1 className="text-2xl font-bold">PERTUKANGAN EMAS ALIFF</h1>
        <h2 className="text-lg font-semibold">PAYMENT COLLECTION</h2>
      </div>

      <div className="flex justify-between text-sm mb-4">
        <div>
          <p><span className="font-semibold">Date from:</span> <span className="uppercase">{formatDateTimeMY(datefrom)}</span></p>
          <p><span className="font-semibold">Date to:</span> <span className="uppercase">{formatDateTimeMY(dateto) || formatDateTimeMY(datefrom)}</span></p>
          <p><span className="font-semibold">Status:</span> <span className="uppercase">{formatStatus(status)}</span></p>
        </div>
        <div>
          <p>Print Date: {getCurrentDate()}</p>
          <p>Print Time: {getCurrentTime()}</p>
        </div>
      </div>

      {/* Table */}
      <div className="table-wrapper print-table mb-0">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-y-[1.5px] border-black">
              <th className="text-left py-2 px-1">No.</th>
              <th className="text-left py-2 px-1">ID</th>
              <th className="text-left py-2 px-1">Customer Name</th>
              <th className="text-left py-2 px-1">Item</th>
              <th className="text-left py-2 px-1">Payment Type</th>
              <th className="text-left py-2 px-1">Date Created</th>
              <th className="text-left py-2 px-1">Time Pay</th>
              <th className="text-left py-2 px-1">Amount</th>
            </tr>
          </thead>
          <tbody>
            {data.map((item, index) => (
              <tr
                key={index}
                className="break-inside-avoid uppercase border-b border-gray-300 align-top"
              >
                <td className="px-1 py-2">{index + 1}</td>
                <td className="px-1 py-2">{item.refno || item.purchaseno || ''}</td>
                <td className="px-1 py-2">{item.customername}</td>
                <td className="px-1 py-2">{item.inventory?.name}</td>
                <td className="px-1 py-2">{item.paymenttype}</td>
                <td className="px-1 py-2">{formatDateTimeMY(item.date)}</td>
                <td className="px-1 py-2">{item.paymenttime}</td>
                <td className="px-1 py-2">{item.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer Total */}
      <div className="text-right text-sm mt-4 border-t-2 pt-2 font-semibold">
        Total (RM): {grandTotal}
      </div>

      {/* Page number */}
      <div className="text-right text-sm mt-2 mb-10">End of Report</div>

      {error && <div className="text-red-500 text-sm">{error}</div>}
    </div>
  );
};

export default PrintFinance;
