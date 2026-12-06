/** @format */

import React from "react";
import { Link } from "react-router-dom";
import { MapPin, Mail, Phone, ExternalLink } from "lucide-react";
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
		<footer className="bg-[#0B2240] text-white border-t-4 border-[#C8922B]">
			<div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
				<div className="grid grid-cols-1 md:grid-cols-4 gap-8">
					{/* Logo and Description */}
					<div className="col-span-1 md:col-span-2">
						<div className="flex items-center space-x-3 mb-4">
							<div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center p-1">
								<img src="/images/dblogo.png" alt="DBU Crest" className="w-8 h-8 object-contain rounded-full" />
							</div>
							<div>
								<h3 className="text-lg font-bold text-white">
									Temari<span className="text-[#E3B34C]">Net</span>
								</h3>
								<p className="text-slate-300 text-sm">Debre Berhan University Student Union</p>
							</div>
						</div>
						<p className="text-slate-300 text-sm max-w-md leading-relaxed mb-4">
							TemariNet is the unified institutional gateway to student governance, campus services, club ecosystems, and student life at Debre Berhan University.
						</p>
					</div>

					{/* Quick Links & Network */}
					<div>
						<h4 className="text-sm uppercase tracking-wider font-bold text-[#E3B34C] mb-4">Quick Links</h4>
						<ul className="space-y-2 mb-6 text-sm">
							<li>
								<Link to="/elections" className="text-slate-300 hover:text-white transition-colors">
									Elections
								</Link>
							</li>
							<li>
								<Link to="/clubs" className="text-slate-300 hover:text-white transition-colors">
									Clubs
								</Link>
							</li>
							<li>
								<Link to="/services" className="text-slate-300 hover:text-white transition-colors">
									Services
								</Link>
							</li>
							<li>
								<Link to="/latest" className="text-slate-300 hover:text-white transition-colors">
									Latest Updates
								</Link>
							</li>
						</ul>
						<h4 className="text-sm uppercase tracking-wider font-bold text-[#E3B34C] mb-3">Campus Network</h4>
						<ul className="space-y-2 text-sm">
							<li>
								<a
									href="https://www.dbu.edu.et/"
									target="_blank"
									rel="noreferrer"
									className="text-slate-200 hover:text-[#E3B34C] inline-flex items-center gap-1.5 transition-colors"
								>
									<span>Visit DBU Main Website</span>
									<ExternalLink className="w-3.5 h-3.5" />
								</a>
							</li>
						</ul>
					</div>

					{/* Contact form */}
					<div>
						<h4 className="text-sm uppercase tracking-wider font-bold text-[#E3B34C] mb-4">Contact Us</h4>
						<ul className="space-y-3 text-slate-300 text-sm">
							<li className="flex items-start space-x-2.5">
								<MapPin className="w-4 h-4 text-[#E3B34C] shrink-0 mt-0.5" />
								<span>DBU Campus, Student Affairs Office</span>
							</li>
							<li className="flex items-center space-x-2.5">
								<Mail className="w-4 h-4 text-[#E3B34C] shrink-0" />
								<span>studentaffairs@dbu.edu.et</span>
							</li>
							<li className="flex items-center space-x-2.5">
								<Phone className="w-4 h-4 text-[#E3B34C] shrink-0" />
								<span>+251940414243</span>
							</li>
							<li>
								<Link to="/contact" className="text-slate-300 hover:text-[#E3B34C] transition-colors">
									Send a message
								</Link>
							</li>
						</ul>
					</div>
				</div>

				<div className="border-t border-slate-700/80 mt-8 pt-6 text-center text-slate-400 text-xs">
					<p>
						&copy; {new Date().getFullYear()} Debre Berhan University Student Union &middot; TemariNet. All rights reserved.
					</p>
				</div>
			</div>
		</footer>
	);
}
