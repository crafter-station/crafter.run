"use client";

import { type DependencyList, useEffect } from "react";

import {
	registerWebMcpTools,
	type WebMcpToolDefinition,
} from "@/lib/webmcp";

export function useWebMcpTools(
	createTools: () => WebMcpToolDefinition[],
	deps: DependencyList,
) {
	useEffect(() => {
		const controller = new AbortController();
		registerWebMcpTools(createTools(), controller.signal);
		return () => controller.abort();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, deps);
}
