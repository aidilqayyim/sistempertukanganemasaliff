import React from "react";

const App = () => {
  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="w-64 bg-yellow-700 text-white p-4 space-y-4">
        <h2 className="text-xl font-bold">LOGO</h2>
        <nav className="space-y-2">
          <a href="#" className="block hover:bg-yellow-900 p-2 rounded">Invoice</a>
          <a href="#" className="block hover:bg-yellow-900 p-2 rounded">Booking Receipts</a>
          <a href="#" className="block hover:bg-yellow-900 p-2 rounded">Used Gold Receipts</a>
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-6 overflow-y-auto">
        {/* Top Header */}
        <header className="bg-white shadow p-4 mb-6">
          <h1 className="text-2xl font-bold text-yellow-800">Dashboard</h1>
          <p className="text-sm text-gray-500">Welcome to the Jewellery Shop Management System</p>
        </header>

        {/* Search Criteria like the screenshot */}
        <section className="bg-white p-6 shadow rounded mb-6">
          <h2 className="text-lg font-semibold text-gray-700 mb-4">Form Invoice</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input type="text" placeholder="Customer Name" className="border p-2 rounded" />
            <input type="text" placeholder="Invoice No" className="border p-2 rounded" />
            <select className="border p-2 rounded">
              <option>Type (Emas / Perak / Suasa)</option>
              <option>Emas</option>
              <option>Perak</option>
              <option>Suasa</option>
            </select>
            <input type="date" className="border p-2 rounded" />
            <input type="text" placeholder="Salesman" className="border p-2 rounded" />
            <input type="text" placeholder="Gold Price (RM/gram)" className="border p-2 rounded" />
          </div>
          <div className="flex gap-2 mt-4">
            <button className="bg-yellow-600 text-white px-4 py-2 rounded">Submit</button>
            <button className="bg-gray-300 px-4 py-2 rounded">Reset</button>
          </div>
        </section>

        {/* Recent Result Table */}
        <section className="bg-white p-4 shadow rounded">
          <h2 className="text-lg font-semibold text-gray-700 mb-4">Recent Invoices</h2>
          <div className="overflow-auto">
            <table className="min-w-full table-auto border">
              <thead>
                <tr className="bg-yellow-600 text-white text-sm">
                  <th className="p-2 border">No</th>
                  <th className="p-2 border">Date</th>
                  <th className="p-2 border">Customer</th>
                  <th className="p-2 border">Type</th>
                  <th className="p-2 border">Weight</th>
                  <th className="p-2 border">Total</th>
                  <th className="p-2 border">Status</th>
                </tr>
              </thead>
              <tbody>
                <tr className="text-sm">
                  <td className="p-2 border">001</td>
                  <td className="p-2 border">08/05/2025</td>
                  <td className="p-2 border">Nur Aisyah</td>
                  <td className="p-2 border">Emas</td>
                  <td className="p-2 border">10g</td>
                  <td className="p-2 border">RM 3,200</td>
                  <td className="p-2 border">
                    <button className="text-blue-500 underline">View</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
};

export default App;
