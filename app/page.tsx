import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 overflow-x-hidden">
      <div className="container mx-auto px-4 py-20">
        <div className="max-w-3xl mx-auto text-center">
          {/* Logo/Title */}
          <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6">
            Group Link
          </h1>
          
          {/* Tagline */}
          <p className="text-xl md:text-2xl text-gray-600 mb-12">
            Coordinate trips, events, and groups effortlessly
          </p>
          
          {/* Main CTA Button */}
          <Link
            href="/create"
            className="inline-block bg-indigo-600 hover:bg-indigo-700 text-white text-lg font-semibold px-8 py-4 rounded-xl shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
          >
            Create a Group
          </Link>
          
          {/* Features Section */}
          <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <div className="text-4xl mb-4">✅</div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Track Tasks
              </h3>
              <p className="text-gray-600">
                Assign and complete tasks together
              </p>
            </div>
            
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <div className="text-4xl mb-4">💰</div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Split Expenses
              </h3>
              <p className="text-gray-600">
                Track who paid and settle up easily
              </p>
            </div>
            
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <div className="text-4xl mb-4">📎</div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Share Files
              </h3>
              <p className="text-gray-600">
                Upload receipts, tickets, and photos
              </p>
            </div>
          </div>
          
          {/* How It Works */}
          <div className="mt-20">
            <h2 className="text-2xl font-bold text-gray-900 mb-8">
              How it works
            </h2>
            
            <div className="space-y-6 text-left max-w-2xl mx-auto">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center font-semibold">
                  1
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1">Create a group</h4>
                  <p className="text-gray-600">Give it a name and optional description</p>
                </div>
              </div>
              
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center font-semibold">
                  2
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1">Share the link</h4>
                  <p className="text-gray-600">Anyone with the link can join - no signup required</p>
                </div>
              </div>
              
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center font-semibold">
                  3
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1">Coordinate together</h4>
                  <p className="text-gray-600">Add tasks, split expenses, and share files in one place</p>
                </div>
              </div>
            </div>
          </div>
          
          {/* Secondary CTA */}
          <div className="mt-16">
            <Link
              href="/create"
              className="inline-block bg-white border-2 border-indigo-600 text-indigo-600 hover:bg-indigo-50 text-lg font-semibold px-8 py-4 rounded-xl shadow-sm hover:shadow-md transition-all"
            >
              Get Started Free
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
