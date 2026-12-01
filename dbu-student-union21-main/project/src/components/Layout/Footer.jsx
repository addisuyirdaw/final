/** @format */

import React from "react";
import { Link } from "react-router-dom";
import "../../app.css";

export function Footer({ compact = false }) {
	if (compact) {
		return (
			<footer className="bg-white border-t border-slate-200/80 text-slate-500">
				<div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
					<p>
						&copy; {new Date().getFullYear()} TemariNet &middot; Debre Berhan University Student Union
					</p>
					<div className="flex items-center gap-4 font-medium">
						<Link to="/clubs" className="hover:text-sky-700 transition-colors">
							Clubs
						</Link>
						<Link to="/events" className="hover:text-sky-700 transition-colors">
							Events
						</Link>
						<Link to="/services" className="hover:text-sky-700 transition-colors">
							Services
						</Link>
						<a
							href="https://www.dbu.edu.et/"
							target="_blank"
							rel="noreferrer"
							className="hover:text-sky-700 transition-colors">
							DBU Site
						</a>
					</div>
				</div>
			</footer>
		);
	}

	return (
		<footer className="bg-gray-900 text-white">
			<div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
				<div className="grid grid-cols-1 md:grid-cols-4 gap-8">
					{/* Logo and Description */}
					<div className="col-span-1 md:col-span-2">
						<div className="flex items-center space-x-3 mb-4">
							<div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
								<span className="text-white font-bold">DBU</span>
							</div>
							<div>
								<h3 className="text-lg font-bold text-white">
									Temari<span className="text-[#FF7A00]">Net</span>
								</h3>
								<p className="text-gray-400 text-sm">Debre Berhan University Student Union</p>
							</div>
						</div>
						<p className="text-gray-400 mb-4">
							TemariNet is the unified gateway to student governance, campus services, club ecosystems, and student life at Debre Berhan University.
						</p>

						<div className="flex space-x-3">
							<a href="#" className="hover:text-blue-200">
								<i class="fab fa-facebook"></i>
							</a>
							<a href="#" className="hover:text-blue-200">
								<i class="fab fa-telegram"></i>
							</a>
							<a href="#" className="hover:text-blue-200">
								<i class="fab fa-instagram"></i>
							</a>
							<a href="#" className="hover:text-blue-200">
								<i class="fab fa-tiktok"></i>
							</a>
						</div>
					</div>

					{/* Quick Links & Network */}
					<div>
						<h4 className="text-lg font-semibold mb-4">Quick Links</h4>
						<ul className="space-y-2 mb-6">
							<li>
								<Link
									to="/elections"
									className="text-gray-400 hover:text-white">
									Elections
								</Link>
							</li>
							<li>
								<Link to="/clubs" className="text-gray-400 hover:text-white">
									Clubs
								</Link>
							</li>
							<li>
								<Link to="/services" className="text-gray-400 hover:text-white">
									Services
								</Link>
							</li>
							<li>
								<Link to="/latest" className="text-gray-400 hover:text-white">
									Latest News
								</Link>
							</li>
						</ul>
						<h4 className="text-lg font-semibold mb-4">Campus Network</h4>
						<ul className="space-y-2">
							<li>
								<a href="https://www.dbu.edu.et/" target="_blank" rel="noreferrer" className="text-blue-400 hover:text-blue-300">
									Visit DBU Main Website
								</a>
							</li>
						</ul>
					</div>

					{/* Contact Info */}
					<div>
						<h4 className="text-lg font-semibold mb-4">Contact Us</h4>
						<ul className="space-y-2 text-gray-400">
							<li className="flex items-center space-x-2">
								<i class="fas fa-map-marker-alt p-2 text-white"></i>
								<span>DBU Campus, Student Affairs Office</span>
							</li>
							<li className="flex items-center space-x-2">
								<i class="fas fa-envelope p-2 text-white"></i>

								<span>studentaffairs@dbu.edu.et</span>
							</li>
							<li className="flex items-center space-x-2">
								<i class="fas fa-phone p-2 text-white"></i>
								<span>+251940414243</span>
							</li>
						</ul>
					</div>
				</div>

				<div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-400">
					<p>
						&copy; {new Date().getFullYear()} Debre Berhan University Student
						Affairs. All rights reserved.
					</p>
				</div>
			</div>
		</footer>
	);
}
